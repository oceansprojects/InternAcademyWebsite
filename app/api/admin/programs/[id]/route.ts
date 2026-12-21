import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { validateSyllabusUrl } from "@/lib/syllabus";
import {
  extractProgramFieldErrors,
  programPayloadSchema,
} from "@/validators/program.validator";
import {
  getProgramById,
  getProgramSlugAliasesByProgramId,
  updateProgram,
  deleteProgram,
} from "@/services/program.service";
import {
  findLocalSyllabusFile,
  resolveSyllabusForProgram,
} from "@/lib/syllabus-files";
import {
  findLocalCourseImageFile,
  resolveCourseImageForProgram,
} from "@/lib/course-images";
import { invalidateInternBotKnowledgeCache } from "@/lib/internbot";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;

    const program = await getProgramById(id);

    if (!program) {
      return NextResponse.json(
        {
          success: false,
          message: "Program not found",
        },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const aliases = await getProgramSlugAliasesByProgramId(program.id);
    const candidate = {
      id: String(program.id),
      slug: String(program.slug),
      title: program.title ? String(program.title) : null,
      syllabus_url: program.syllabus_url ? String(program.syllabus_url) : null,
      card_image_url: program.card_image_url ? String(program.card_image_url) : null,
      aliases,
    };

    return NextResponse.json(
      {
        success: true,
        data: {
          ...program,
          detected_local_syllabus: findLocalSyllabusFile(candidate),
          resolved_syllabus: resolveSyllabusForProgram(candidate),
          detected_folder_image: findLocalCourseImageFile(candidate),
          resolved_card_image: resolveCourseImageForProgram(candidate),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Internal Server Error",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;
    const rawBody = await request.json();
    const parsed = programPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      const fieldErrors = extractProgramFieldErrors(parsed.error);
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid program data.",
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const v = parsed.data;
    const syllabusCheck = validateSyllabusUrl(v.syllabus_url);
    const cleanSyllabusUrl = syllabusCheck.normalized
      ? v.syllabus_url.trim()
      : null;

    const aliases = await getProgramSlugAliasesByProgramId(id);
    const localFile = findLocalSyllabusFile({
      slug: v.slug,
      title: v.title,
      aliases,
    });
    const syllabusSource: "url" | "local" | "none" = cleanSyllabusUrl
      ? "url"
      : localFile
      ? "local"
      : "none";

    const updated = await updateProgram(id, {
      ...v,
      syllabus_url: cleanSyllabusUrl,
      syllabus_source: syllabusSource,
    });

    if (!updated) {
      return NextResponse.json(
        {
          success: false,
          message: "Program not found",
        },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    invalidateInternBotKnowledgeCache();

    const candidate = {
      id: String(updated.id),
      slug: String(updated.slug),
      title: updated.title ? String(updated.title) : null,
      syllabus_url: updated.syllabus_url ? String(updated.syllabus_url) : null,
      card_image_url: updated.card_image_url ? String(updated.card_image_url) : null,
      aliases,
    };

    return NextResponse.json(
      {
        success: true,
        data: {
          ...updated,
          detected_local_syllabus: findLocalSyllabusFile(candidate),
          resolved_syllabus: resolveSyllabusForProgram(candidate),
          detected_folder_image: findLocalCourseImageFile(candidate),
          resolved_card_image: resolveCourseImageForProgram(candidate),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update program",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;

    await deleteProgram(id);
    invalidateInternBotKnowledgeCache();

    return NextResponse.json(
      {
        success: true,
        message: "Program deleted successfully",
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete program",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
