import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { validateSyllabusUrl } from "@/lib/syllabus";
import {
  extractProgramFieldErrors,
  programPayloadSchema,
} from "@/validators/program.validator";
import {
  getAllProgramSlugAliasesMap,
  getPrograms,
  createProgram,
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

export async function GET() {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const [programs, aliasesMap] = await Promise.all([
      getPrograms(),
      getAllProgramSlugAliasesMap(),
    ]);

    const enriched = programs.map((p: any) => {
      const candidate = {
        id: String(p.id),
        slug: String(p.slug),
        title: p.title ? String(p.title) : null,
        syllabus_url: p.syllabus_url ? String(p.syllabus_url) : null,
        card_image_url: p.card_image_url ? String(p.card_image_url) : null,
        aliases: aliasesMap.get(String(p.id)) ?? [],
      };
      return {
        ...p,
        detected_local_syllabus: findLocalSyllabusFile(candidate),
        resolved_syllabus: resolveSyllabusForProgram(candidate),
        detected_folder_image: findLocalCourseImageFile(candidate),
        resolved_card_image: resolveCourseImageForProgram(candidate),
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: enriched,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch programs",
      },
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
    const rawBody = await req.json();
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
    const localFile = findLocalSyllabusFile({ slug: v.slug, title: v.title });
    const syllabusSource: "url" | "local" | "none" = cleanSyllabusUrl
      ? "url"
      : localFile
      ? "local"
      : "none";

    const program = await createProgram({
      ...v,
      syllabus_url: cleanSyllabusUrl,
      syllabus_source: syllabusSource,
    });
    invalidateInternBotKnowledgeCache();

    return NextResponse.json(
      {
        success: true,
        data: {
          ...program,
          detected_local_syllabus: localFile,
          resolved_syllabus: resolveSyllabusForProgram({
            id: String(program.id),
            slug: String(program.slug),
            title: program.title,
            syllabus_url: program.syllabus_url,
          }),
          detected_folder_image: findLocalCourseImageFile({
            slug: program.slug,
            title: program.title,
          }),
          resolved_card_image: resolveCourseImageForProgram({
            id: String(program.id),
            slug: String(program.slug),
            title: program.title,
            card_image_url: program.card_image_url,
          }),
        },
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "23505" &&
      "constraint" in error &&
      (error as { constraint: string }).constraint === "programs_slug_key"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A program with this slug already exists. Please choose a different slug.",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create program",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
