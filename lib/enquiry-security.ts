import crypto from "node:crypto";

export const ENQUIRY_MIN_FILL_TIME_MS = 3_000;
export const ENQUIRY_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

interface TimeTrapPayload {
  iat: number;
  exp: number;
  jti: string;
}

export type TimeTrapVerifyResult =
  | { valid: true; iat: number; exp: number; jti: string }
  | {
      valid: false;
      code: "INVALID_TOKEN" | "TOKEN_EXPIRED" | "SUBMITTED_TOO_FAST";
      message: string;
    };

let missingIpCounter = 0;

export function getEnquiryTokenSecret(): string {
  const secret = process.env.ENQUIRY_TOKEN_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "ENQUIRY_TOKEN_SECRET is required and missing. Configure ENQUIRY_TOKEN_SECRET in .env.local or deployment environment variables."
    );
  }
  return secret;
}

export function getEnquiryIpSalt(): string {
  const salt = process.env.ENQUIRY_IP_SALT?.trim();
  if (!salt) {
    throw new Error(
      "ENQUIRY_IP_SALT is required and missing. Configure ENQUIRY_IP_SALT in .env.local or deployment environment variables."
    );
  }
  return salt;
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

export function mintEnquiryToken(issuedAtMs = Date.now()): {
  token: string;
  expiresAt: string;
  minFillMs: number;
} {
  const secret = getEnquiryTokenSecret();
  const payload: TimeTrapPayload = {
    iat: issuedAtMs,
    exp: issuedAtMs + ENQUIRY_TOKEN_TTL_MS,
    jti: crypto.randomBytes(16).toString("hex"),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64, secret);
  return {
    token: `${payloadB64}.${sig}`,
    expiresAt: new Date(payload.exp).toISOString(),
    minFillMs: ENQUIRY_MIN_FILL_TIME_MS,
  };
}

export function verifyEnquiryToken(
  tokenRaw: string,
  nowMs = Date.now()
): TimeTrapVerifyResult {
  const secret = getEnquiryTokenSecret();
  const token = String(tokenRaw || "").trim();
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return {
      valid: false,
      code: "INVALID_TOKEN",
      message: "Invalid or missing form verification token. Please refresh the page.",
    };
  }

  const [payloadB64, providedSig] = parts;
  const expectedSig = signPayload(payloadB64, secret);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return {
      valid: false,
      code: "INVALID_TOKEN",
      message: "Invalid form verification token. Please refresh the page and try again.",
    };
  }

  let parsed: TimeTrapPayload;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return {
      valid: false,
      code: "INVALID_TOKEN",
      message: "Malformed form verification token. Please refresh the page.",
    };
  }

  if (
    typeof parsed?.iat !== "number" ||
    typeof parsed?.exp !== "number" ||
    typeof parsed?.jti !== "string" ||
    !/^[a-f0-9]{16,64}$/i.test(parsed.jti) ||
    !Number.isFinite(parsed.iat) ||
    !Number.isFinite(parsed.exp)
  ) {
    return {
      valid: false,
      code: "INVALID_TOKEN",
      message: "Malformed form verification token. Please refresh the page.",
    };
  }

  if (nowMs > parsed.exp) {
    return {
      valid: false,
      code: "TOKEN_EXPIRED",
      message: "Your enquiry session expired. Please submit again cleanly.",
    };
  }

  if (nowMs - parsed.iat < ENQUIRY_MIN_FILL_TIME_MS) {
    return {
      valid: false,
      code: "SUBMITTED_TOO_FAST",
      message: "Please take a moment to review your details before submitting.",
    };
  }

  return { valid: true, iat: parsed.iat, exp: parsed.exp, jti: parsed.jti };
}

/**
 * Trusted client IP extraction for Vercel hosting:
 * 1) `x-real-ip` (set/overwritten by Vercel Edge to true connecting IP)
 * 2) `x-vercel-forwarded-for` (Vercel trusted edge header)
 * Never trusts spoofable left-most `x-forwarded-for`.
 * Returns `null` when neither trusted header exists so callers skip per-IP rate limiting
 * rather than collapsing unrelated users into a shared "unknown" bucket.
 */
export function getTrustedClientIp(headers: Headers): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    const clean = realIp.replace(/^::ffff:/i, "");
    if (/^[0-9a-fA-F:.]{3,45}$/.test(clean)) return clean;
  }

  const vercelFwd = headers.get("x-vercel-forwarded-for")?.trim();
  if (vercelFwd) {
    const first = vercelFwd.split(",")[0]?.trim().replace(/^::ffff:/i, "");
    if (first && /^[0-9a-fA-F:.]{3,45}$/.test(first)) return first;
  }

  return null;
}

export function recordMissingTrustedIp(endpoint: string): number {
  missingIpCounter += 1;
  console.warn("[enquiry] No trusted client IP header present; skipping IP rate limit", {
    endpoint,
    missingTrustedIpCount: missingIpCounter,
  });
  return missingIpCounter;
}

export function hashIp(ip: string): string {
  const salt = getEnquiryIpSalt();
  return crypto.createHmac("sha256", salt).update(`ip:${ip}`).digest("hex");
}

export function hashEmail(emailLower: string): string {
  const salt = getEnquiryIpSalt();
  return crypto.createHmac("sha256", salt).update(`email:${emailLower}`).digest("hex");
}

/**
 * Strictly enforce same-origin on POST /api/enquiry.
 * Rejects cross-site Sec-Fetch-Site headers and mismatched or missing Origin headers.
 */
export function verifySameOrigin(req: Request): { ok: true } | { ok: false; reason: string } {
  const secFetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") {
    return { ok: false, reason: `disallowed_sec_fetch_site:${secFetchSite}` };
  }

  const originHeader = req.headers.get("origin")?.trim();
  if (!originHeader && secFetchSite !== "same-origin") {
    return { ok: false, reason: "missing_origin_header" };
  }

  if (originHeader) {
    let originUrl: URL;
    try {
      originUrl = new URL(originHeader);
    } catch {
      return { ok: false, reason: "invalid_origin_header" };
    }

    const allowedOrigins = new Set<string>();
    try {
      allowedOrigins.add(new URL(req.url).origin);
    } catch {
      // Ignore malformed request URL
    }

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto") || (new URL(req.url).protocol.replace(":", "") || "https");
    if (host) {
      allowedOrigins.add(`${proto}://${host}`);
      allowedOrigins.add(`http://${host}`);
      allowedOrigins.add(`https://${host}`);
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (appUrl) {
      try {
        allowedOrigins.add(new URL(appUrl).origin);
      } catch {
        // Ignore invalid configured app URL
      }
    }

    if (!allowedOrigins.has(originUrl.origin)) {
      return { ok: false, reason: "origin_mismatch" };
    }
  }

  return { ok: true };
}
