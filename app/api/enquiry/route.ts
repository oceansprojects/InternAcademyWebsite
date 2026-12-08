import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  getClientIp,
  hashEmail,
  hashIp,
  verifyEnquiryToken,
  verifySameOrigin,
} from "@/lib/enquiry-security";
import { checkEnquiryRateLimit } from "@/lib/rate-limit";
import { parseAndNormalizeEnquiry } from "@/validators/enquiry.validator";
import { submitEnquiry } from "@/services/enquiry.service";

const MAX_BODY_BYTES = 10 * 1024;
const SUBMIT_IP_LIMIT = 5;
const SUBMIT_IP_WINDOW_SECONDS = 15 * 60;
const SUBMIT_EMAIL_LIMIT = 3;
const SUBMIT_EMAIL_WINDOW_SECONDS = 60 * 60;
const SUCCESS_MESSAGE =
  "Thank you! Your enquiry has been received. Our team will review your details and reach out soon.";

export async function POST(req: Request) {
  try {
    const originCheck = verifySameOrigin(req);
    if (!originCheck.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Cross-origin requests are not allowed.",
          code: "FORBIDDEN_ORIGIN",
        },
        { status: 403 }
      );
    }

    const contentType = req.headers.get("content-type")?.toLowerCase() || "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        {
          success: false,
          message: "Content-Type must be application/json.",
          code: "INVALID_CONTENT_TYPE",
        },
        { status: 415 }
      );
    }

    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Request body exceeds the 10 KB size limit.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    const buf = await req.arrayBuffer();
    if (buf.byteLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Request body exceeds the 10 KB size limit.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(Buffer.from(buf).toString("utf8"));
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Malformed JSON payload.",
          code: "INVALID_JSON",
        },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json(
        {
          success: false,
          message: "Request body must be a JSON object.",
          code: "INVALID_JSON",
        },
        { status: 400 }
      );
    }

    const ipHash = hashIp(getClientIp(req.headers));
    const ipRate = await checkEnquiryRateLimit(
      `submit-ip:${ipHash}`,
      SUBMIT_IP_LIMIT,
      SUBMIT_IP_WINDOW_SECONDS
    );
    if (!ipRate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You have submitted too many enquiries recently. Please wait a few minutes before trying again.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
        }
      );
    }

    const normalized = parseAndNormalizeEnquiry(rawBody);
    if (!normalized.ok) {
      return NextResponse.json(
        {
          success: false,
          message: normalized.message,
          code: "VALIDATION_ERROR",
          errors: normalized.errors,
        },
        { status: 400 }
      );
    }

    // Honeypot tripped: return identical success response without writing to DB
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
      return NextResponse.json(
        {
          success: false,
          message: tokenCheck.message,
          code: tokenCheck.code,
        },
        { status: 400 }
      );
    }

    const emailRate = await checkEnquiryRateLimit(
      `submit-email:${hashEmail(normalized.data.email)}`,
      SUBMIT_EMAIL_LIMIT,
      SUBMIT_EMAIL_WINDOW_SECONDS
    );
    if (!emailRate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many enquiries were sent from this email address recently. Please try again later.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailRate.retryAfterSeconds) },
        }
      );
    }

    const result = await submitEnquiry(normalized.data, {
      ipHash,
      userAgent: req.headers.get("user-agent"),
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message,
          code: result.code,
        },
        { status: 400 }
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
    console.error(
      "[POST /api/enquiry Error]:",
      error instanceof Error ? error.message : "unknown_error"
    );
    return NextResponse.json(
      {
        success: false,
        message: "An unexpected error occurred while submitting your enquiry.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
