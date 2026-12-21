import { sql, withReadRetry, extractDbErrorCause } from "@/lib/db";
import { programs as fallbackPrograms } from "@/lib/seed-data";
import { resolveCourseImageForProgram } from "@/lib/course-images";
import {
  getGlobalShowCoursePrices,
  sanitizePublicProgramPricing,
} from "@/lib/price-visibility";

export async function getPrograms() {
  try {
    const programs = await withReadRetry("getPrograms", () => sql`
      SELECT *
      FROM programs
      ORDER BY created_at DESC;
    `);

    return programs;
  } catch (error) {
    console.error("[getPrograms] DB error:", extractDbErrorCause(error));
    return [];
  }
}

export async function getPublishedPrograms() {
  try {
    const programs = await withReadRetry("getPublishedPrograms", () => sql`
      SELECT *
      FROM programs
      WHERE is_published = TRUE
      ORDER BY is_popular DESC, created_at DESC;
    `);

    if (!programs.length) return [];

    const techMap = new Map<string, Array<{ label: string; icon_url?: string | null }>>();
    try {
      const techRows = await withReadRetry("getPublishedProgramTechs", () => sql`
        SELECT program_id, label, icon_url
        FROM program_technologies
        ORDER BY sort_order ASC
      `);
      for (const row of techRows) {
        const pid = String(row.program_id);
        const list = techMap.get(pid) || [];
        list.push({ label: String(row.label), icon_url: row.icon_url });
        techMap.set(pid, list);
      }
    } catch {
      // Fail open without breaking programs listing
    }

    return programs.map((p: any) => ({
      ...p,
      technologies: techMap.get(String(p.id)) ?? [],
    }));
  } catch (error) {
    console.error("[getPublishedPrograms] DB error:", extractDbErrorCause(error));
    return [];
  }
}

export async function createProgram(data: {
  slug: string;
  title: string;
  subtitle?: string;
  category?: string;
  duration_weeks: number;
  batch_mode: "online" | "offline" | "hybrid";
  schedule?: string;
  location?: string;
  base_price: number;
  discounted_price: number;
  card_image_url?: string;
  show_price?: boolean | null;

  syllabus_url?: string | null;
  syllabus_source?: "none" | "url" | "local";
  demo_video_url?: string;
  demo_video_duration_mins?: number;
  demo_video_description?: string;

  meta_title?: string;
  meta_description?: string;

  is_published?: boolean;
  is_popular?: boolean;

  cohort_start?: string;
}) {
  const result = await sql`
    INSERT INTO programs (
      slug,
      title,
      subtitle,
      category,
      duration_weeks,
      batch_mode,
      schedule,
      location,
      base_price,
      discounted_price,

      syllabus_url,
      syllabus_source,
      demo_video_url,
      demo_video_duration_mins,
      demo_video_description,
      card_image_url,
      show_price,

      meta_title,
      meta_description,

      is_published,
      is_popular,

      cohort_start
    )
    VALUES (
      ${data.slug},
      ${data.title},
      ${data.subtitle ?? null},
      ${data.category ?? null},
      ${data.duration_weeks},
      ${data.batch_mode},
      ${data.schedule ?? null},
      ${data.location ?? null},
      ${data.base_price},
      ${data.discounted_price},

      ${data.syllabus_url ?? null},
      ${data.syllabus_source ?? "none"},
      ${data.demo_video_url ?? null},
      ${data.demo_video_duration_mins ?? 0},
      ${data.demo_video_description ?? null},
      ${data.card_image_url ?? null},
      ${data.show_price ?? null},

      ${data.meta_title ?? null},
      ${data.meta_description ?? null},

      ${data.is_published ?? false},
      ${data.is_popular ?? false},

      ${data.cohort_start || null}
    )
    RETURNING *;
  `;

  return result[0];
}

export async function getProgramById(id: string) {
  const result = await withReadRetry("getProgramById", () => sql`
    SELECT *
    FROM programs
    WHERE id = ${id};
  `);

  return result[0] ?? null;
}

export async function updateProgram(
  id: string,
  data: {
    slug: string;
    title: string;
    subtitle?: string;
    category?: string;
    duration_weeks: number;
    batch_mode: "online" | "offline" | "hybrid";
    schedule?: string;
    location?: string;
    base_price: number;
    discounted_price: number;

    syllabus_url?: string | null;
    syllabus_source?: "none" | "url" | "local";
    demo_video_url?: string;
    demo_video_duration_mins?: number;
    demo_video_description?: string;
    card_image_url?: string;
    show_price?: boolean | null;

    meta_title?: string;
    meta_description?: string;

    is_published?: boolean;
    is_popular?: boolean;

    cohort_start?: string;
  }
) {
  const result = await sql`
    UPDATE programs
    SET
      slug = ${data.slug},
      title = ${data.title},
      subtitle = ${data.subtitle ?? null},
      category = ${data.category ?? null},
      duration_weeks = ${data.duration_weeks},
      batch_mode = ${data.batch_mode},
      schedule = ${data.schedule ?? null},
      location = ${data.location ?? null},

      base_price = ${data.base_price},
      discounted_price = ${data.discounted_price},

      syllabus_url = ${data.syllabus_url ?? null},
      syllabus_source = ${data.syllabus_source ?? "none"},
      demo_video_url = ${data.demo_video_url ?? null},
      demo_video_duration_mins = ${data.demo_video_duration_mins ?? 0},
      demo_video_description = ${data.demo_video_description ?? null},
      card_image_url = ${data.card_image_url ?? null},
      show_price = ${data.show_price ?? null},

      meta_title = ${data.meta_title ?? null},
      meta_description = ${data.meta_description ?? null},

      is_published = ${data.is_published ?? false},
      is_popular = ${data.is_popular ?? false},

      cohort_start = ${data.cohort_start || null},

      updated_at = NOW()

    WHERE id = ${id}

    RETURNING *;
  `;

  return result[0] ?? null;
}

export async function isProgramSlugAvailable(
  slug: string,
  excludeProgramId?: string
): Promise<boolean> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return false;

  const existingProg = excludeProgramId
    ? await sql`
        SELECT id FROM programs WHERE slug = ${clean} AND id <> ${excludeProgramId}::uuid LIMIT 1
      `
    : await sql`
        SELECT id FROM programs WHERE slug = ${clean} LIMIT 1
      `;
  if (existingProg.length > 0) return false;

  try {
    const aliasHit = await sql`
      SELECT old_slug FROM program_slug_aliases WHERE old_slug = ${clean} LIMIT 1
    `;
    if (aliasHit.length > 0) return false;
  } catch {
    // Table optional before 014
  }

  return true;
}

export async function duplicateProgram(sourceId: string) {
  const srcRes = await sql`
    SELECT * FROM programs WHERE id = ${sourceId} LIMIT 1
  `;
  const src = srcRes[0];
  if (!src) {
    return null;
  }

  const baseSlug = `${src.slug}-copy`;
  let candidateSlug = baseSlug;
  let suffix = 2;
  while (true) {
    const hit = await sql`
      SELECT id FROM programs WHERE slug = ${candidateSlug} LIMIT 1
    `;
    if (hit.length === 0) break;
    candidateSlug = `${baseSlug}-${suffix++}`;
  }

  const insProg = await sql`
    INSERT INTO programs (
      slug, title, subtitle, category, duration_weeks, batch_mode, schedule, location,
      base_price, discounted_price, is_popular, is_published, cohort_start,
      syllabus_url, syllabus_source, demo_video_url, demo_video_duration_mins, demo_video_description,
      card_image_url, show_price, meta_title, meta_description
    ) VALUES (
      ${candidateSlug},
      ${`${src.title} (Copy)`},
      ${src.subtitle},
      ${src.category},
      ${src.duration_weeks},
      ${src.batch_mode},
      ${src.schedule},
      ${src.location},
      ${src.base_price},
      ${src.discounted_price},
      ${false},
      ${false},
      ${src.cohort_start},
      ${src.syllabus_url},
      ${src.syllabus_source ?? "none"},
      ${src.demo_video_url},
      ${src.demo_video_duration_mins ?? 0},
      ${src.demo_video_description},
      ${src.card_image_url},
      ${src.show_price ?? null},
      ${src.meta_title},
      ${src.meta_description}
    )
    RETURNING *
  `;
  const cloned = insProg[0];
  const newId = String(cloned.id);

  try {
    await sql`
      INSERT INTO program_section_config (program_id, section, is_enabled, sort_order)
      SELECT ${newId}::uuid, section, is_enabled, sort_order
      FROM program_section_config WHERE program_id = ${sourceId}::uuid
    `;

    await sql`
      INSERT INTO program_overview (program_id, intro_text)
      SELECT ${newId}::uuid, intro_text
      FROM program_overview WHERE program_id = ${sourceId}::uuid
    `;

    await sql`
      INSERT INTO program_summary_cards (program_id, label, value, icon, sort_order)
      SELECT ${newId}::uuid, label, value, icon, sort_order
      FROM program_summary_cards WHERE program_id = ${sourceId}::uuid
    `;

    const mods = await sql`
      SELECT id, phase_label, title, objective, sort_order
      FROM curriculum_modules WHERE program_id = ${sourceId}::uuid ORDER BY sort_order
    `;
    for (const m of mods) {
      const newMod = await sql`
        INSERT INTO curriculum_modules (program_id, phase_label, title, objective, sort_order)
        VALUES (${newId}::uuid, ${m.phase_label}, ${m.title}, ${m.objective}, ${m.sort_order})
        RETURNING id
      `;
      await sql`
        INSERT INTO curriculum_topics (module_id, topic, sort_order)
        SELECT ${String(newMod[0].id)}::uuid, topic, sort_order
        FROM curriculum_topics WHERE module_id = ${String(m.id)}::uuid ORDER BY sort_order
      `;
    }

    await sql`
      INSERT INTO program_technologies (program_id, label, icon_url, sort_order)
      SELECT ${newId}::uuid, label, icon_url, sort_order
      FROM program_technologies WHERE program_id = ${sourceId}::uuid
    `;

    await sql`
      INSERT INTO program_projects (program_id, title, description, level, image_url, sort_order)
      SELECT ${newId}::uuid, title, description, level, image_url, sort_order
      FROM program_projects WHERE program_id = ${sourceId}::uuid
    `;

    await sql`
      INSERT INTO program_faq_assignments (program_id, faq_id, sort_order)
      SELECT ${newId}::uuid, faq_id, sort_order
      FROM program_faq_assignments WHERE program_id = ${sourceId}::uuid
    `;

    await sql`
      INSERT INTO program_enquiry_domains (program_id, domain_key)
      SELECT ${newId}::uuid, domain_key
      FROM program_enquiry_domains WHERE program_id = ${sourceId}::uuid
      ON CONFLICT DO NOTHING
    `;

    return cloned;
  } catch (error) {
    try {
      await sql`DELETE FROM programs WHERE id = ${newId}::uuid`;
    } catch {}
    throw error;
  }
}

export async function deleteProgram(id: string) {
  await sql`
    DELETE FROM programs
    WHERE id = ${id};
  `;
}

export async function getProgramBySlug(slug: string) {
  try {
    const rows = await withReadRetry("getProgramBySlug", () => sql`
      SELECT *
      FROM programs
      WHERE slug = ${slug}
      LIMIT 1
    `);

    return rows[0] ?? null;
  } catch (error) {
    console.error(`[getProgramBySlug:${slug}] DB error:`, extractDbErrorCause(error));
    return null;
  }
}

export async function resolveProgramSlugAlias(slug: string): Promise<string | null> {
  try {
    const rows = await withReadRetry("resolveProgramSlugAlias", () => sql`
      SELECT p.slug
      FROM program_slug_aliases a
      JOIN programs p ON p.id = a.program_id
      WHERE a.old_slug = ${slug}
      LIMIT 1
    `);
    return rows[0]?.slug ? String(rows[0].slug) : null;
  } catch (error) {
    console.error(`[resolveProgramSlugAlias:${slug}] DB error:`, extractDbErrorCause(error));
    return null;
  }
}

export async function getProgramBySlugOrAlias(slug: string) {
  const direct = await getProgramBySlug(slug);
  if (direct) return direct;
  const canonicalSlug = await resolveProgramSlugAlias(slug);
  if (!canonicalSlug) return null;
  return getProgramBySlug(canonicalSlug);
}

export async function getProgramSlugAliasesByProgramId(programId: string): Promise<string[]> {
  try {
    const rows = await withReadRetry("getProgramSlugAliasesByProgramId", () => sql`
      SELECT old_slug
      FROM program_slug_aliases
      WHERE program_id = ${programId}::uuid
    `);
    return rows.map((r) => String(r.old_slug)).filter(Boolean);
  } catch {
    return [];
  }
}

export async function getAllProgramSlugAliasesMap(): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  try {
    const rows = await withReadRetry("getAllProgramSlugAliasesMap", () => sql`
      SELECT program_id, old_slug
      FROM program_slug_aliases
    `);
    for (const r of rows) {
      const pid = String(r.program_id);
      const list = map.get(pid) || [];
      list.push(String(r.old_slug));
      map.set(pid, list);
    }
  } catch {
    // Graceful when table does not exist yet
  }
  return map;
}

function getFallbackFeaturedPrograms(globalShowPrices: boolean) {
  return fallbackPrograms.slice(0, 4).map((p) => {
    const resolvedImage = resolveCourseImageForProgram({
      id: p.id,
      slug: p.slug,
      title: p.title,
      card_image_url: p.thumbnail_url,
    });
    const sanitized = sanitizePublicProgramPricing(
      {
        id: p.id,
        slug: p.slug,
        title: p.title,
        subtitle: p.category || "Offline Cohort",
        duration_weeks: p.duration_weeks,
        is_popular: p.popular ?? false,
        is_published: true,
        base_price: p.price_mrp,
        discounted_price: p.price_selling,
        card_image_url: resolvedImage.url,
        technologies: p.skills?.map((s) => ({ label: s })) ?? [],
      },
      globalShowPrices
    );
    return sanitized;
  });
}

export async function getFeaturedPrograms() {
  const globalShowPrices = await getGlobalShowCoursePrices();
  try {
    const programs = await withReadRetry("getFeaturedPrograms", () => sql`
      SELECT *
      FROM programs
      WHERE is_published = TRUE
      ORDER BY is_popular DESC, created_at DESC
      LIMIT 4;
    `);

    if (!programs || programs.length === 0) {
      return getFallbackFeaturedPrograms(globalShowPrices);
    }

    const result = await Promise.all(
      programs.map(async (program: any) => {
        const resolvedImage = resolveCourseImageForProgram({
          id: String(program.id),
          slug: String(program.slug),
          title: program.title ? String(program.title) : null,
          card_image_url: program.card_image_url
            ? String(program.card_image_url)
            : null,
        });
        let technologies: any[] = [];
        try {
          technologies = await withReadRetry("getFeaturedProgramTech", () => sql`
            SELECT
              label,
              icon_url
            FROM program_technologies
            WHERE program_id = ${program.id}
            ORDER BY sort_order ASC;
          `);
        } catch {
          technologies = [];
        }

        const sanitized = sanitizePublicProgramPricing(
          {
            ...program,
            card_image_url: resolvedImage.url,
            technologies,
          },
          globalShowPrices
        );
        return sanitized;
      })
    );

    return result;
  } catch (error) {
    console.error("[getFeaturedPrograms] Falling back to seed data:", extractDbErrorCause(error));
    return getFallbackFeaturedPrograms(globalShowPrices);
  }
}