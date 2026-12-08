import { NextResponse } from "next/server";
import {
  getClientIp,
  hashIp,
  mintEnquiryToken,
} from "@/lib/enquiry-security";
import { checkEnquiryRateLimit } from "@/lib/rate-limit";

const TOKEN_RATE_LIMIT = 30;
const TOKEN_WINDOW_SECONDS = 60;

export async function GET(req: Request) {
  try {
    const ipHash = hashIp(getClientIp(req.headers));
    const rl = await checkEnquiryRateLimit(
      `token-ip:${ipHash}`,
      TOKEN_RATE_LIMIT,
      TOKEN_WINDOW_SECONDS
    );

    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many token requests. Please wait a moment and try again.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(rl.retryAfterSeconds),
          },
        }
      );
    }

    const minted = mintEnquiryToken();
    return NextResponse.json(
      {
        success: true,
        data: minted,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/enquiry/token Error]:", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json(
      {
        success: false,
        message: "Unable to initialize enquiry session.",
        code: "SERVER_ERROR",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
