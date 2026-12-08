import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import {
  ENQUIRY_STATUS_VALUES,
  ENQUIRY_TYPE_VALUES,
  INTEREST_DOMAIN_VALUES,
} from "@/constants/enquiry";
import { getAdminEnquiries } from "@/services/enquiry.service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().slice(0, 120);
    const rawType = searchParams.get("type") || "all";
    const rawDomain = searchParams.get("domain") || "all";
    const rawStatus = searchParams.get("status") || "all";
    const rawSort = searchParams.get("sort") || "newest";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("pageSize") || "20", 10) || 20)
    );

    const type =
      rawType === "all" || (ENQUIRY_TYPE_VALUES as readonly string[]).includes(rawType)
        ? rawType
        : "all";
    const domain =
      rawDomain === "all" || (INTEREST_DOMAIN_VALUES as readonly string[]).includes(rawDomain)
        ? rawDomain
        : "all";
    const status =
      rawStatus === "all" || (ENQUIRY_STATUS_VALUES as readonly string[]).includes(rawStatus)
        ? rawStatus
        : "all";
    const sort =
      rawSort === "oldest" || rawSort === "last_submitted" ? rawSort : "newest";

    const result = await getAdminEnquiries({
      q,
      type,
      domain,
      status,
      sort,
      page,
      pageSize,
    });

    return NextResponse.json(
      {
        success: true,
        data: result.enquiries,
        pagination: result.pagination,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(
      "[GET /api/admin/enquiries Error]:",
      error instanceof Error ? error.message : "unknown_error"
    );
    return NextResponse.json(
      { success: false, message: "Failed to fetch enquiries.", code: "SERVER_ERROR" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
