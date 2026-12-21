import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import {
  createSuccessStory,
  getAdminSuccessStories,
} from "@/services/success-story.service";
import { successStoryPayloadSchema } from "@/validators/success-story.validator";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const stories = await getAdminSuccessStories();
    return NextResponse.json(
      { success: true, data: stories },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/admin/success-stories Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch success stories." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const body = await req.json();
    const parsed = successStoryPayloadSchema.safeParse(body);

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

    const created = await createSuccessStory(parsed.data);

    return NextResponse.json(
      {
        success: true,
        message: "Success story added.",
        data: created,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[POST /api/admin/success-stories Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to create success story." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
