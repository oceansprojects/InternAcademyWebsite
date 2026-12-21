import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { reorderSuccessStory } from "@/services/success-story.service";
import { successStoryReorderSchema } from "@/validators/success-story.validator";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const body = await req.json();
    const parsed = successStoryReorderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid reorder request.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const stories = await reorderSuccessStory(
      parsed.data.id,
      parsed.data.direction
    );

    return NextResponse.json(
      { success: true, data: stories },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[POST /api/admin/success-stories/reorder Error]:", error);
    const msg =
      error instanceof Error && error.message.includes("not found")
        ? error.message
        : "Failed to reorder success stories.";
    return NextResponse.json(
      { success: false, message: msg },
      { status: msg.includes("not found") ? 404 : 500, headers: NO_STORE_HEADERS }
    );
  }
}
