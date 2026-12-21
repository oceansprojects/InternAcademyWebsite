import { sql, withReadRetry } from "@/lib/db";

const SETTINGS_CACHE_TTL_MS = 10_000;

let cachedGlobalShowPrices: {
  value: boolean;
  fetchedAtMs: number;
} | null = null;

export function invalidatePriceVisibilityCache(): void {
  cachedGlobalShowPrices = null;
}

function parseJsonbBoolean(raw: unknown): boolean {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim().toLowerCase();
    return trimmed === "true";
  }
  return false;
}

/**
 * Reads global `show_course_prices` from `site_settings` with a short TTL cache.
 * Fails closed (`false`) if missing or unreachable so hidden prices never leak.
 */
export async function getGlobalShowCoursePrices(): Promise<boolean> {
  const now = Date.now();
  if (
    cachedGlobalShowPrices &&
    now - cachedGlobalShowPrices.fetchedAtMs < SETTINGS_CACHE_TTL_MS
  ) {
    return cachedGlobalShowPrices.value;
  }

  try {
    const rows = await withReadRetry("getGlobalShowCoursePrices", () => sql`
      SELECT value
      FROM site_settings
      WHERE key = 'show_course_prices'
      LIMIT 1
    `);

    const resolved = rows.length > 0 ? parseJsonbBoolean(rows[0].value) : false;
    cachedGlobalShowPrices = {
      value: resolved,
      fetchedAtMs: now,
    };
    return resolved;
  } catch (error) {
    console.warn(
      "[price-visibility] Unable to read site_settings; defaulting to false:",
      error instanceof Error ? error.message : "unknown_error"
    );
    return false;
  }
}

export async function setGlobalShowCoursePrices(enabled: boolean): Promise<boolean> {
  const boolVal = Boolean(enabled);
  const rows = await sql`
    INSERT INTO site_settings (key, value)
    VALUES ('show_course_prices', ${JSON.stringify(boolVal)}::jsonb)
    ON CONFLICT (key) DO UPDATE SET
      value = EXCLUDED.value,
      updated_at = NOW()
    RETURNING value
  `;
  const resolved = rows.length > 0 ? parseJsonbBoolean(rows[0].value) : boolVal;
  cachedGlobalShowPrices = {
    value: resolved,
    fetchedAtMs: Date.now(),
  };
  return resolved;
}

/**
 * Effective rule: program override wins when explicitly boolean; otherwise follows global setting.
 */
export function resolveEffectivePriceVisibility(
  programShowPrice: boolean | null | undefined,
  globalShowPrices: boolean
): boolean {
  if (typeof programShowPrice === "boolean") {
    return programShowPrice;
  }
  return Boolean(globalShowPrices);
}

/**
 * Enforces price hiding at the data source by stripping price/discount keys when hidden
 * and exposing `price_visible` and `can_enroll` booleans instead.
 */
export function sanitizePublicProgramPricing<T extends Record<string, any>>(
  program: T,
  globalShowPrices: boolean
): Omit<T, "base_price" | "discounted_price" | "show_price" | "discount" | "discount_percent"> & {
  price_visible: boolean;
  can_enroll: boolean;
  base_price?: number;
  discounted_price?: number;
} {
  const priceVisible = resolveEffectivePriceVisibility(
    program.show_price as boolean | null | undefined,
    globalShowPrices
  );
  const discounted = Number(program.discounted_price) || 0;
  const isPublished =
    program.is_published === undefined ? true : Boolean(program.is_published);
  const canEnroll = isPublished && discounted > 0;

  const rest: Record<string, any> = { ...program };
  delete rest.show_price;
  delete rest.discount;
  delete rest.discount_percent;
  delete rest.price_mrp;
  delete rest.price_selling;

  if (!priceVisible) {
    delete rest.base_price;
    delete rest.discounted_price;
    return {
      ...(rest as T),
      price_visible: false,
      can_enroll: canEnroll,
    };
  }

  return {
    ...(rest as T),
    base_price: Number(program.base_price) || 0,
    discounted_price: discounted,
    price_visible: true,
    can_enroll: canEnroll,
  };
}
