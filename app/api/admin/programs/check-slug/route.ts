import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { isProgramSlugAvailable } from "@/services/program.service";
import { findLocalSyllabusFile } from "@/lib/syllabus-files";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { searchParams } = new URL(req.url);
    const slug = String(searchParams.get("slug") || "").trim().toLowerCase();
    const excludeId = String(searchParams.get("excludeId") || "").trim() || undefined;
    const title = String(searchParams.get("title") || "").trim() || undefined;

    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json(
        {
          success: true,
          data: {
            available: false,
            validFormat: false,
            detected_local_syllabus: title
              ? findLocalSyllabusFile({ slug: slug || title, title })
              : null,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const available = await isProgramSlugAvailable(slug, excludeId);
    const detectedLocal = findLocalSyllabusFile({ slug, title });

    return NextResponse.json(
      {
        success: true,
        data: {
          available,
          validFormat: true,
          detected_local_syllabus: detectedLocal,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/admin/programs/check-slug Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to check slug availability." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
