import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { verifyAdminSession } from "@/lib/admin-auth";
import {
  getProgramSlugAliasesByProgramId,
  resolveProgramSlugAlias,
} from "@/services/program.service";
import { resolveSyllabusForProgram } from "@/lib/syllabus-files";
import { resolveCourseImageForProgram } from "@/lib/course-images";
import {
  getGlobalShowCoursePrices,
  sanitizePublicProgramPricing,
} from "@/lib/price-visibility";
import { getOverview } from "@/services/overview.service";
import { getSummaryCards } from "@/services/summary-card.service";
import { getTechnologies } from "@/services/technology.service";
import { getProjects } from "@/services/project.service";
import { getCurriculumModulesWithTopics } from "@/services/curriculum-module.service";
import { getFacultyForProgram } from "@/services/programFaculty.service";
import { getTestimonials } from "@/services/testimonial.service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    // Find program by slug
    const programResult = await sql`
      SELECT * FROM programs WHERE slug = ${slug} LIMIT 1;
    `;

    if (!programResult || programResult.length === 0) {
      const canonicalSlug = await resolveProgramSlugAlias(slug);
      if (canonicalSlug && canonicalSlug !== slug) {
        return NextResponse.redirect(
          new URL(`/api/programs/${encodeURIComponent(canonicalSlug)}`, request.url),
          { status: 301 }
        );
      }

      return NextResponse.json(
        { success: false, message: "Program not found" },
        { status: 404 }
      );
    }

    const program = programResult[0];

    if (!program.is_published) {
      const authCheck = await verifyAdminSession();
      if (!authCheck.authorized) {
        return NextResponse.json(
          { success: false, message: "Program not found" },
          { status: 404 }
        );
      }
    }

    // Fetch all related data in parallel
    const [overview, summaryCards, technologies, projects, curriculum, faculty, testimonials, aliases, sections, globalShowPrices] = await Promise.all([
      getOverview(program.id),
      getSummaryCards(program.id),
      getTechnologies(program.id),
      getProjects(program.id),
      getCurriculumModulesWithTopics(program.id),
      getFacultyForProgram(program.id),
      getTestimonials(program.id),
      getProgramSlugAliasesByProgramId(program.id),
      sql`
        SELECT section::text AS section, is_enabled, sort_order
        FROM program_section_config
        WHERE program_id = ${program.id}
        ORDER BY sort_order ASC
      `.catch(() => []),
      getGlobalShowCoursePrices(),
    ]);

    const resolvedImage = resolveCourseImageForProgram({
      id: String(program.id),
      slug: String(program.slug),
      title: program.title ? String(program.title) : null,
      card_image_url: program.card_image_url ? String(program.card_image_url) : null,
      aliases,
    });

    const syllabus = resolveSyllabusForProgram({
      id: String(program.id),
      slug: String(program.slug),
      title: program.title ? String(program.title) : null,
      syllabus_url: program.syllabus_url ? String(program.syllabus_url) : null,
      aliases,
    });

    const sanitizedProgram = sanitizePublicProgramPricing(program, globalShowPrices);

    return NextResponse.json(
      {
        success: true,
        data: {
          program: {
            ...sanitizedProgram,
            card_image_url: resolvedImage.url,
          },
          syllabus,
          overview,
          summaryCards,
          technologies,
          projects,
          curriculum,
          faculty,
          testimonials,
          sections,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch program" },
      { status: 500 }
    );
  }
}
