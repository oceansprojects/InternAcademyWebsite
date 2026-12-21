import crypto from "node:crypto";

/**
 * Verifies a Vercel Cron or external cron trigger using `Authorization: Bearer <CRON_SECRET>`.
 * Fails closed (returns false) whenever `CRON_SECRET` is unset or empty, and never trusts
 * spoofable request headers such as `x-vercel-cron` alone.
 */
export function isAuthorizedCronRequest(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return false;
  }

  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return false;
  }

  const expected = `Bearer ${cronSecret}`;
  const actualBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
