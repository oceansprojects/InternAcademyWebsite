import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { adminEnquiryPatchSchema } from "@/validators/enquiry.validator";
import {
  getAdminEnquiryById,
  updateAdminEnquiry,
} from "@/services/enquiry.service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const uuidSchema = z.string().uuid();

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
        { success: false, message: "Invalid enquiry ID.", code: "INVALID_ID" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const enquiry = await getAdminEnquiryById(id);
    if (!enquiry) {
      return NextResponse.json(
        { success: false, message: "Enquiry not found.", code: "NOT_FOUND" },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: true, data: enquiry },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(
      "[GET /api/admin/enquiries/[id] Error]:",
      error instanceof Error ? error.message : "unknown_error"
    );
    return NextResponse.json(
      { success: false, message: "Failed to load enquiry.", code: "SERVER_ERROR" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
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
        { success: false, message: "Invalid enquiry ID.", code: "INVALID_ID" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const contentType = req.headers.get("content-type")?.toLowerCase() || "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        { success: false, message: "Content-Type must be application/json.", code: "INVALID_CONTENT_TYPE" },
        { status: 415, headers: NO_STORE_HEADERS }
      );
    }

    let rawBody: unknown;
    try {
      const buf = await req.arrayBuffer();
      if (buf.byteLength > 10 * 1024) {
        return NextResponse.json(
          { success: false, message: "Payload exceeds 10 KB limit.", code: "PAYLOAD_TOO_LARGE" },
          { status: 413, headers: NO_STORE_HEADERS }
        );
      }
      rawBody = JSON.parse(Buffer.from(buf).toString("utf8"));
    } catch {
      return NextResponse.json(
        { success: false, message: "Malformed JSON body.", code: "INVALID_JSON" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = adminEnquiryPatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid update payload.",
          code: "VALIDATION_ERROR",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const adminId = String((authCheck.session?.user as { id?: string } | undefined)?.id || "");
    if (!uuidSchema.safeParse(adminId).success) {
      return NextResponse.json(
        { success: false, message: "Invalid admin session.", code: "UNAUTHORIZED" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const updated = await updateAdminEnquiry({
      id,
      adminId,
      status: parsed.data.status,
      adminNotes: parsed.data.adminNotes,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Enquiry not found.", code: "NOT_FOUND" },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Enquiry updated successfully.",
        data: updated,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(
      "[PATCH /api/admin/enquiries/[id] Error]:",
      error instanceof Error ? error.message : "unknown_error"
    );
    return NextResponse.json(
      { success: false, message: "Failed to update enquiry.", code: "SERVER_ERROR" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
