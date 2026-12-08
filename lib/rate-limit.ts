import { sql, withPreConnectRetry } from "./db";
import {
  getTrustedClientIp,
  hashIp,
  recordMissingTrustedIp,
} from "./enquiry-security";

export const ENQUIRY_RATE_LIMITS = {
  submitPerIp: {
    limit: 30,
    windowSeconds: 60 * 60, // 30 / hour per IP (shared campus Wi-Fi)
  },
  submitPerEmail: {
    limit: 3,
    windowSeconds: 60 * 60, // 3 / hour per email
  },
  lookupPerIp: {
    limit: 300,
    windowSeconds: 60, // 300 / min per IP for college/city search
  },
  tokenPerIp: {
    limit: 30,
    windowSeconds: 60, // 30 / min per IP
  },
} as const;

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

/**
 * Bounded batch purge of expired rows (`expires_at <= NOW()`) in `enquiry_rate_limits`.
 * Safe to invoke opportunistically in production on ~1% of rate-limit calls.
 */
export async function pruneExpiredEnquiryRateLimits(
  batchLimit = 100
): Promise<number> {
  const safeLimit = Math.min(500, Math.max(1, Math.floor(batchLimit)));
  const rows = await sql`
    DELETE FROM enquiry_rate_limits
    WHERE rate_key IN (
      SELECT rate_key
      FROM enquiry_rate_limits
      WHERE expires_at <= NOW()
      ORDER BY expires_at ASC
      LIMIT ${safeLimit}
    )
    RETURNING rate_key
  `;
  return rows.length;
}

function maybeOpportunisticPurge(): void {
  if (Math.random() < 0.01) {
    void pruneExpiredEnquiryRateLimits(100).catch((err) => {
      console.warn(
        "[enquiry_rate_limits] Opportunistic purge skipped:",
        err instanceof Error ? err.message : "unknown_error"
      );
    });
  }
}

/**
 * Atomic PostgreSQL fixed-window rate limiter backed by `enquiry_rate_limits`.
 */
export async function checkEnquiryRateLimit(
  rateKey: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  maybeOpportunisticPurge();
  const rows = await withPreConnectRetry("checkEnquiryRateLimit", () => sql`
    INSERT INTO enquiry_rate_limits (rate_key, window_start, request_count, expires_at)
    VALUES (${rateKey}, NOW(), 1, NOW() + (${windowSeconds} * INTERVAL '1 second'))
    ON CONFLICT (rate_key) DO UPDATE SET
      window_start = CASE
        WHEN enquiry_rate_limits.expires_at <= NOW() THEN NOW()
        ELSE enquiry_rate_limits.window_start
      END,
      request_count = CASE
        WHEN enquiry_rate_limits.expires_at <= NOW() THEN 1
        ELSE enquiry_rate_limits.request_count + 1
      END,
      expires_at = CASE
        WHEN enquiry_rate_limits.expires_at <= NOW() THEN NOW() + (${windowSeconds} * INTERVAL '1 second')
        ELSE enquiry_rate_limits.expires_at
      END
    RETURNING
      request_count,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expires_at - NOW()))))::int AS retry_after
  `);

  const row = rows[0];
  const count = Number(row?.request_count ?? 1);
  const retryAfterSeconds = Number(row?.retry_after ?? windowSeconds);

  return {
    allowed: count <= limit,
    count,
    limit,
    retryAfterSeconds,
  };
}

/**
 * Atomically mark a signed time-trap token jti as consumed in `enquiry_rate_limits`.
 * Returns true if freshly consumed, false if the token jti was already used (unless expired).
 */
export async function consumeSingleUseTokenKey(
  rateKey: string,
  expiresAtIso: string
): Promise<boolean> {
  maybeOpportunisticPurge();
  const rows = await withPreConnectRetry("consumeSingleUseTokenKey", () => sql`
    INSERT INTO enquiry_rate_limits (rate_key, window_start, request_count, expires_at)
    VALUES (${rateKey}, NOW(), 1, ${expiresAtIso}::timestamptz)
    ON CONFLICT (rate_key) DO NOTHING
    RETURNING rate_key
  `);
  return Boolean(rows[0]?.rate_key);
}

/**
 * Best-effort per-IP rate limit for public read-only autocomplete lookups.
 * Enforces 429 when exceeded, but logs and falls open if IP salt env or
 * rate-limit storage is unavailable so public college/city dropdowns never 500.
 */
export async function checkLookupRateLimitBestEffort(
  headers: Headers,
  endpoint: string
): Promise<{ limited: true; retryAfterSeconds: number } | { limited: false }> {
  const trustedIp = getTrustedClientIp(headers);
  if (!trustedIp) {
    recordMissingTrustedIp(endpoint);
    return { limited: false };
  }

  try {
    const ipHash = hashIp(trustedIp);
    const rl = await checkEnquiryRateLimit(
      `search-ip:${ipHash}`,
      ENQUIRY_RATE_LIMITS.lookupPerIp.limit,
      ENQUIRY_RATE_LIMITS.lookupPerIp.windowSeconds
    );
    if (!rl.allowed) {
      return { limited: true, retryAfterSeconds: rl.retryAfterSeconds };
    }
  } catch (err) {
    console.warn(
      `[${endpoint}] Skipping lookup rate limit due to config/DB error:`,
      err instanceof Error ? err.message : "unknown_error"
    );
  }

  return { limited: false };
}
