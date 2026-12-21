import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { isAuthorizedCronRequest } from "@/lib/cron-auth";

export const dynamic = "force-dynamic";

async function handleExpireOpportunities(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const updated = await sql`
      UPDATE internship_opportunities
      SET status = 'expired'::opportunity_status,
          is_active = FALSE,
          updated_at = NOW()
      WHERE status = 'active'
        AND application_deadline IS NOT NULL
        AND application_deadline <= NOW()
      RETURNING id, title, application_deadline
    `;

    return NextResponse.json({
      success: true,
      expiredCount: updated.length,
      expiredIds: updated.map((row: Record<string, unknown>) => String(row.id)),
    });
  } catch (err) {
    console.error("[expire-opportunities] Cron error:", err);
    return NextResponse.json(
      { error: "Failed to expire past-deadline opportunities" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return handleExpireOpportunities(req);
}

export async function POST(req: Request) {
  return handleExpireOpportunities(req);
}
