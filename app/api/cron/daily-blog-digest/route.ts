import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/cron-auth";
import { processDailyBlogEmails } from "@/services/daily-digest.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // Allow sufficient time for email dispatching

export async function GET(req: Request) {
  try {
    if (!isAuthorizedCronRequest(req)) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized: Invalid or missing CRON_SECRET token.",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);

    const force = searchParams.get("force") === "true";
    const limitArticles = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 3;

    console.log(`[Cron Route /api/cron/daily-blog-digest] Triggered (force=${force}, limit=${limitArticles})`);

    const result = await processDailyBlogEmails({ force, limitArticles });

    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    console.error("[Cron Route Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Internal server error",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  // Support POST as well for external webhooks/triggers
  return GET(req);
}
