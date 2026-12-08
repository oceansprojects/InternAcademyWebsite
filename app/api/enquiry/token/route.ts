import { NextResponse } from "next/server";
import {
  getTrustedClientIp,
  hashIp,
  mintEnquiryToken,
  recordMissingTrustedIp,
} from "@/lib/enquiry-security";
import { extractDbErrorCause } from "@/lib/db";
import {
  checkEnquiryRateLimit,
  ENQUIRY_RATE_LIMITS,
} from "@/lib/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(req: Request) {
  try {
    const trustedIp = getTrustedClientIp(req.headers);
    if (trustedIp) {
      const ipHash = hashIp(trustedIp);
      const rl = await checkEnquiryRateLimit(
        `token-ip:${ipHash}`,
        ENQUIRY_RATE_LIMITS.tokenPerIp.limit,
        ENQUIRY_RATE_LIMITS.tokenPerIp.windowSeconds
      );

      if (!rl.allowed) {
        return NextResponse.json(
          {
            success: false,
            message: "You are requesting sessions too quickly. Please wait a minute and try again.",
            code: "RATE_LIMITED",
          },
          {
            status: 429,
            headers: {
              ...NO_STORE_HEADERS,
              "Retry-After": String(rl.retryAfterSeconds),
            },
          }
        );
      }
    } else {
      recordMissingTrustedIp("GET /api/enquiry/token");
    }

    const minted = mintEnquiryToken();
    return NextResponse.json(
      {
        success: true,
        data: minted,
      },
      {
        status: 200,
        headers: NO_STORE_HEADERS,
      }
    );
  } catch (error) {
    console.error("[GET /api/enquiry/token Error]:", extractDbErrorCause(error));
    return NextResponse.json(
      {
        success: false,
        message: "Unable to initialize enquiry session.",
        code: "SERVER_ERROR",
      },
      {
        status: 500,
        headers: NO_STORE_HEADERS,
      }
    );
  }
}
