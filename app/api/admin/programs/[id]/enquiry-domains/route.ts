import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { MAPPABLE_INTEREST_DOMAINS } from "@/constants/enquiry";
import {
  getProgramEnquiryDomains,
  setProgramEnquiryDomains,
} from "@/services/program-domain.service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const uuidSchema = z.string().uuid();
const putSchema = z
  .object({
    domainKeys: z.array(z.enum(MAPPABLE_INTEREST_DOMAINS)).max(20),
  })
  .strict();

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid program ID." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const domains = await getProgramEnquiryDomains(id);
    return NextResponse.json(
      { success: true, data: domains },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/admin/programs/[id]/enquiry-domains Error]:", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json(
      { success: false, message: "Failed to load enquiry domains." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid program ID." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Malformed JSON body." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = putSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid domain mapping payload.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const updated = await setProgramEnquiryDomains(id, parsed.data.domainKeys);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Program not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Enquiry domain mappings updated.",
        data: updated,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[PUT /api/admin/programs/[id]/enquiry-domains Error]:", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json(
      { success: false, message: "Failed to save enquiry domains." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
