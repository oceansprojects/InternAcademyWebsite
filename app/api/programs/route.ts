import { NextResponse } from "next/server";
import {
  getAllProgramSlugAliasesMap,
  getPublishedPrograms,
} from "@/services/program.service";
import { resolveSyllabusForProgram } from "@/lib/syllabus-files";
import { resolveCourseImageForProgram } from "@/lib/course-images";
import {
  getGlobalShowCoursePrices,
  sanitizePublicProgramPricing,
} from "@/lib/price-visibility";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [programs, aliasesMap, globalShowPrices] = await Promise.all([
      getPublishedPrograms(),
      getAllProgramSlugAliasesMap(),
      getGlobalShowCoursePrices(),
    ]);

    const enriched = programs.map((p: any) => {
      const aliases = aliasesMap.get(String(p.id)) ?? [];
      const resolvedImage = resolveCourseImageForProgram({
        id: String(p.id),
        slug: String(p.slug),
        title: p.title ? String(p.title) : null,
        card_image_url: p.card_image_url ? String(p.card_image_url) : null,
        aliases,
      });
      const syllabus = resolveSyllabusForProgram({
        id: String(p.id),
        slug: String(p.slug),
        title: p.title ? String(p.title) : null,
        syllabus_url: p.syllabus_url ? String(p.syllabus_url) : null,
        aliases,
      });

      const sanitized = sanitizePublicProgramPricing(p, globalShowPrices);
      return {
        ...sanitized,
        card_image_url: resolvedImage.url,
        syllabus,
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: enriched,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch programs",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
