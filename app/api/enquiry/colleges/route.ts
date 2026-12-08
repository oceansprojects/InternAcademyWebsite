import { NextResponse } from "next/server";
import { extractDbErrorCause } from "@/lib/db";
import {
  getTrustedClientIp,
  hashIp,
  recordMissingTrustedIp,
} from "@/lib/enquiry-security";
import {
  checkEnquiryRateLimit,
  ENQUIRY_RATE_LIMITS,
} from "@/lib/rate-limit";
import { lookupQuerySchema } from "@/validators/enquiry.validator";
import { searchEnquiryColleges } from "@/services/enquiry.service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(req: Request) {
  try {
    const trustedIp = getTrustedClientIp(req.headers);
    if (trustedIp) {
      const ipHash = hashIp(trustedIp);
      const rl = await checkEnquiryRateLimit(
        `search-ip:${ipHash}`,
        ENQUIRY_RATE_LIMITS.lookupPerIp.limit,
        ENQUIRY_RATE_LIMITS.lookupPerIp.windowSeconds
      );

      if (!rl.allowed) {
        return NextResponse.json(
          {
            success: false,
            message: "You are searching too quickly. Please wait a moment and try again.",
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
      recordMissingTrustedIp("GET /api/enquiry/colleges");
    }

    const { searchParams } = new URL(req.url);
    const parsed = lookupQuerySchema.safeParse({
      q: searchParams.get("q") ?? "",
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Search query must be at least 2 characters.",
          code: "INVALID_QUERY",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const colleges = await searchEnquiryColleges(parsed.data.q, parsed.data.limit);
    return NextResponse.json(
      {
        success: true,
        data: colleges,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/enquiry/colleges Error]:", extractDbErrorCause(error));
    return NextResponse.json(
      {
        success: false,
        message: "Failed to search colleges.",
        code: "SERVER_ERROR",
      },
      {
        status: 500,
        headers: NO_STORE_HEADERS,
      }
    );
  }
}
