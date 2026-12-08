import { NextResponse } from "next/server";
import { getClientIp, hashIp } from "@/lib/enquiry-security";
import { checkEnquiryRateLimit } from "@/lib/rate-limit";
import { lookupQuerySchema } from "@/validators/enquiry.validator";
import { searchEnquiryColleges } from "@/services/enquiry.service";

const SEARCH_RATE_LIMIT = 60;
const SEARCH_WINDOW_SECONDS = 60;

export async function GET(req: Request) {
  try {
    const ipHash = hashIp(getClientIp(req.headers));
    const rl = await checkEnquiryRateLimit(
      `search-ip:${ipHash}`,
      SEARCH_RATE_LIMIT,
      SEARCH_WINDOW_SECONDS
    );

    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many search requests. Please wait a moment.",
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
        { status: 400 }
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
    console.error(
      "[GET /api/enquiry/colleges Error]:",
      error instanceof Error ? error.message : "unknown_error"
    );
    return NextResponse.json(
      {
        success: false,
        message: "Failed to search colleges.",
        code: "SERVER_ERROR",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
