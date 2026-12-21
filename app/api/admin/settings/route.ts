import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import {
  getGlobalShowCoursePrices,
  invalidatePriceVisibilityCache,
  setGlobalShowCoursePrices,
} from "@/lib/price-visibility";
import { invalidateInternBotKnowledgeCache } from "@/lib/internbot";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

const patchSettingsSchema = z.object({
  show_course_prices: z.boolean({
    error: "show_course_prices must be a boolean.",
  }),
});

export async function GET() {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    invalidatePriceVisibilityCache();
    const showCoursePrices = await getGlobalShowCoursePrices();
    return NextResponse.json(
      {
        success: true,
        data: {
          show_course_prices: showCoursePrices,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/admin/settings Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load site settings." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const body = await req.json();
    const parsed = patchSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid settings payload.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const updated = await setGlobalShowCoursePrices(parsed.data.show_course_prices);
    invalidateInternBotKnowledgeCache();

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/enquiry");

    return NextResponse.json(
      {
        success: true,
        message: updated
          ? "Course prices are now shown publicly (subject to per-course overrides)."
          : "Course prices are now hidden publicly (subject to per-course overrides).",
        data: {
          show_course_prices: updated,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[PATCH /api/admin/settings Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update site settings." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
