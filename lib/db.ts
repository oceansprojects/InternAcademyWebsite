import { neon } from "@neondatabase/serverless"

export const sql = neon(process.env.NEON_DATABASE_URL || "")

/** True when a database connection string is configured. */
export const hasDatabase = Boolean(process.env.NEON_DATABASE_URL)

const TRANSIENT_NET_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "UND_ERR_CONNECT_TIMEOUT",
]);

export interface SafeDbCauseInfo {
  message?: string;
  code?: string;
  constraint?: string;
  table?: string;
  errno?: number | string;
  hostname?: string;
}

/**
 * Extract safe non-secret diagnostic details (never logs connection strings, PII,
 * or Postgres error messages/details which may echo offending values).
 */
export function extractDbErrorCause(error: unknown): SafeDbCauseInfo {
  const err = error as Record<string, any> | undefined;
  if (err?.severity) {
    return {
      code: typeof err.code === "string" ? err.code : undefined,
      constraint: typeof err.constraint === "string" ? err.constraint : undefined,
      table: typeof err.table === "string" ? err.table : undefined,
    };
  }
  const srcErr = err?.sourceError as Record<string, any> | undefined;
  const cause = (err?.cause || srcErr?.cause) as Record<string, any> | undefined;
  return {
    message: String(err?.message || "unknown_db_error").slice(0, 200),
    code: typeof cause?.code === "string" ? cause.code : typeof err?.code === "string" ? err.code : undefined,
    errno: cause?.errno ?? err?.errno,
    hostname: typeof cause?.hostname === "string" ? cause.hostname : undefined,
  };
}

/**
 * True ONLY for network/fetch transport failures (not SQL constraint/syntax errors).
 */
export function isTransientNetworkError(error: unknown): boolean {
  const err = error as Record<string, any> | undefined;
  if (!err) return false;
  // SQL-level errors from Postgres (e.g. 23505, 42P01) must never retry
  if (err.severity) return false;

  const info = extractDbErrorCause(err);
  if (info.code && TRANSIENT_NET_CODES.has(info.code)) return true;

  const srcMsg = String(err.sourceError?.message || "");
  if (
    (info.message && /fetch failed|ECONNRESET|ETIMEDOUT|ENOTFOUND/i.test(info.message)) ||
    /fetch failed/i.test(srcMsg)
  ) {
    return true;
  }
  return false;
}

/**
 * Read-only GET helper: retries ONCE (~300 ms delay) ONLY on network-level errors.
 * Never use for writes (POST/PATCH/DELETE) or validation errors.
 */
export async function withReadRetry<T>(
  tag: string,
  fn: () => Promise<T>,
  delayMs = 300
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const info = extractDbErrorCause(error);
    if (!isTransientNetworkError(error)) {
      console.error(`[${tag}] DB error:`, info);
      throw error;
    }
    console.warn(`[${tag}] Transient DB network error, retrying once in ${delayMs}ms:`, info);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    try {
      return await fn();
    } catch (retryError) {
      console.error(`[${tag}] DB retry failed:`, extractDbErrorCause(retryError));
      throw retryError;
    }
  }
}
