import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { extractDbErrorCause, isTransientNetworkError } from "@/lib/db";
import {
  getTrustedClientIp,
  hashEmail,
  hashIp,
  recordMissingTrustedIp,
  verifyEnquiryToken,
  verifySameOrigin,
} from "@/lib/enquiry-security";
import {
  checkEnquiryRateLimit,
  consumeSingleUseTokenKey,
  ENQUIRY_RATE_LIMITS,
} from "@/lib/rate-limit";
import { parseAndNormalizeEnquiry } from "@/validators/enquiry.validator";
import { submitEnquiry } from "@/services/enquiry.service";

const MAX_BODY_BYTES = 10 * 1024;
const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const SUCCESS_MESSAGE =
  "Thank you! Your enquiry has been received. Our team will review your details and reach out soon.";

function errorJson(
  payload: Record<string, unknown>,
  status: number,
  extraHeaders: Record<string, string> = {}
) {
  return NextResponse.json(payload, {
    status,
    headers: { ...NO_STORE_HEADERS, ...extraHeaders },
  });
}

export async function POST(req: Request) {
  try {
    const originCheck = verifySameOrigin(req);
    if (!originCheck.ok) {
      return errorJson(
        {
          success: false,
          message: "Cross-origin requests are not allowed.",
          code: "FORBIDDEN_ORIGIN",
        },
        403
      );
    }

    const contentType = req.headers.get("content-type")?.toLowerCase() || "";
    if (!contentType.includes("application/json")) {
      return errorJson(
        {
          success: false,
          message: "Content-Type must be application/json.",
          code: "INVALID_CONTENT_TYPE",
        },
        415
      );
    }

    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return errorJson(
        {
          success: false,
          message: "Request body exceeds the 10 KB size limit.",
          code: "PAYLOAD_TOO_LARGE",
        },
        413
      );
    }

    const buf = await req.arrayBuffer();
    if (buf.byteLength > MAX_BODY_BYTES) {
      return errorJson(
        {
          success: false,
          message: "Request body exceeds the 10 KB size limit.",
          code: "PAYLOAD_TOO_LARGE",
        },
        413
      );
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(Buffer.from(buf).toString("utf8"));
    } catch {
      return errorJson(
        {
          success: false,
          message: "Malformed JSON payload.",
          code: "INVALID_JSON",
        },
        400
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return errorJson(
        {
          success: false,
          message: "Request body must be a JSON object.",
          code: "INVALID_JSON",
        },
        400
      );
    }

    const trustedIp = getTrustedClientIp(req.headers);
    let ipHash: string | null = null;
    if (trustedIp) {
      ipHash = hashIp(trustedIp);
      const ipRate = await checkEnquiryRateLimit(
        `submit-ip:${ipHash}`,
        ENQUIRY_RATE_LIMITS.submitPerIp.limit,
        ENQUIRY_RATE_LIMITS.submitPerIp.windowSeconds
      );
      if (!ipRate.allowed) {
        return errorJson(
          {
            success: false,
            message:
              "You have reached the hourly submission limit from this connection. Please wait a while before trying again.",
            code: "RATE_LIMITED",
          },
          429,
          { "Retry-After": String(ipRate.retryAfterSeconds) }
        );
      }
    } else {
      recordMissingTrustedIp("POST /api/enquiry");
    }

    const normalized = parseAndNormalizeEnquiry(rawBody);
    if (!normalized.ok) {
      return errorJson(
        {
          success: false,
          message: normalized.message,
          code: "VALIDATION_ERROR",
          errors: normalized.errors,
        },
        400
      );
    }

    // Honeypot tripped: return identical success response without writing DB or burning a token
    if (normalized.isHoneypotTripped) {
      return NextResponse.json(
        {
          success: true,
          message: SUCCESS_MESSAGE,
          data: { id: crypto.randomUUID() },
        },
        { status: 201 }
      );
    }

    const tokenCheck = verifyEnquiryToken(normalized.formToken);
    if (!tokenCheck.valid) {
      return errorJson(
        {
          success: false,
          message: tokenCheck.message,
          code: tokenCheck.code,
        },
        400
      );
    }

    // Enforce single-use time-trap token via enquiry_rate_limits (2h expiry)
    const tokenConsumed = await consumeSingleUseTokenKey(
      `tok:${tokenCheck.jti}`,
      new Date(tokenCheck.exp).toISOString()
    );
    if (!tokenConsumed) {
      return errorJson(
        {
          success: false,
          message: "This form session has already been used. Please refresh and submit again.",
          code: "TOKEN_ALREADY_USED",
        },
        400
      );
    }

    const emailRate = await checkEnquiryRateLimit(
      `submit-email:${hashEmail(normalized.data.email)}`,
      ENQUIRY_RATE_LIMITS.submitPerEmail.limit,
      ENQUIRY_RATE_LIMITS.submitPerEmail.windowSeconds
    );
    if (!emailRate.allowed) {
      return errorJson(
        {
          success: false,
          message:
            "Too many enquiries were submitted with this email address in the past hour. Please try again later.",
          code: "RATE_LIMITED",
        },
        429,
        { "Retry-After": String(emailRate.retryAfterSeconds) }
      );
    }

    const result = await submitEnquiry(normalized.data, {
      ipHash,
      userAgent: req.headers.get("user-agent"),
    });

    if (!result.ok) {
      return errorJson(
        {
          success: false,
          message: result.message,
          code: result.code,
        },
        400
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: SUCCESS_MESSAGE,
        data: { id: result.id },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/enquiry Error]:", extractDbErrorCause(error));
    if (isTransientNetworkError(error)) {
      return errorJson(
        {
          success: false,
          message:
            "Unable to reach our servers right now due to a temporary network issue. Please try submitting again.",
          code: "DB_UNAVAILABLE",
        },
        503,
        { "Retry-After": "3" }
      );
    }
    return errorJson(
      {
        success: false,
        message: "An unexpected error occurred while submitting your enquiry.",
        code: "SERVER_ERROR",
      },
      500
    );
  }
}
