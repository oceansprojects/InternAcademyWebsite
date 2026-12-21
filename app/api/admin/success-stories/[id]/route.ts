import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import {
  deleteSuccessStory,
  getSuccessStoryById,
  updateSuccessStory,
} from "@/services/success-story.service";
import { successStoryPatchSchema } from "@/validators/success-story.validator";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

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
    const story = await getSuccessStoryById(id);
    if (!story) {
      return NextResponse.json(
        { success: false, message: "Success story not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { success: true, data: story },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/admin/success-stories/[id] Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load success story." },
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
    const body = await req.json();
    const parsed = successStoryPatchSchema.safeParse(body);

    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Invalid success story details.";
      return NextResponse.json(
        {
          success: false,
          message: firstError,
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const updated = await updateSuccessStory(id, parsed.data);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Success story not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Success story updated.",
        data: updated,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[PATCH /api/admin/success-stories/[id] Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update success story." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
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
    const deleted = await deleteSuccessStory(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, message: "Success story not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: true, message: "Success story deleted." },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[DELETE /api/admin/success-stories/[id] Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to delete success story." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
