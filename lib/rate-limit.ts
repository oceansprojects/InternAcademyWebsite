import { sql } from "./db";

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
 * Atomic PostgreSQL fixed-window rate limiter backed by `enquiry_rate_limits`.
 */
export async function checkEnquiryRateLimit(
  rateKey: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const rows = await sql`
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
  `;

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
  const rows = await sql`
    INSERT INTO enquiry_rate_limits (rate_key, window_start, request_count, expires_at)
    VALUES (${rateKey}, NOW(), 1, ${expiresAtIso}::timestamptz)
    ON CONFLICT (rate_key) DO NOTHING
    RETURNING rate_key
  `;
  return Boolean(rows[0]?.rate_key);
}
