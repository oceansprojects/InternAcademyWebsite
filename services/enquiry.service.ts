import { sql, withPreConnectRetry, withReadRetry } from "../lib/db";
import type { NormalizedSyllabus } from "../lib/syllabus";
import { resolveSyllabusForProgram } from "../lib/syllabus-files";
import { resolveCourseImageForProgram } from "../lib/course-images";
import {
  getGlobalShowCoursePrices,
  sanitizePublicProgramPricing,
} from "../lib/price-visibility";
import type { NormalizedEnquiryPayload } from "../validators/enquiry.validator";
import type { EnquiryStatus } from "../constants/enquiry";

export interface PublicEnquiryCourse {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  category: string | null;
  duration_weeks: number;
  batch_mode: "online" | "offline" | "hybrid";
  location: string | null;
  cohort_start: string | null;
  card_image_url: string | null;
  is_popular: boolean;
  price_visible: boolean;
  can_enroll: boolean;
  base_price?: number;
  discounted_price?: number;
  technologies: Array<{ label: string; icon_url: string | null }>;
  domain_keys: string[];
  syllabus: NormalizedSyllabus | null;
}

export interface CollegeLookupItem {
  id: string;
  name: string;
  city: string;
}

export interface CityLookupItem {
  id: string;
  name: string;
  state: string;
  stateCode: string;
}

function escapeLikePrefix(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

function normalizeLookupQuery(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Fetch published programs for /enquiry course discovery in a single SQL query
 * with json_agg subqueries for technologies and domain mappings. No PII returned.
 */
export async function getPublishedEnquiryCourses(): Promise<
  PublicEnquiryCourse[]
> {
  const [rows, globalShowPrices] = await Promise.all([
    withPreConnectRetry("GET /api/enquiry/courses preconnect", () =>
      withReadRetry("GET /api/enquiry/courses", () => sql`
    SELECT
      p.id,
      p.slug,
      p.title,
      p.subtitle,
      COALESCE(p.meta_description, p.subtitle) AS description,
      p.category,
      p.duration_weeks,
      p.batch_mode::text AS batch_mode,
      p.location,
      p.cohort_start,
      p.card_image_url,
      p.syllabus_url,
      p.is_popular,
      p.is_published,
      p.base_price,
      p.discounted_price,
      p.show_price,
      COALESCE(
        (
          SELECT json_agg(t_obj ORDER BY t_sort, t_label)
          FROM (
            SELECT
              pt.label AS t_label,
              pt.sort_order AS t_sort,
              json_build_object('label', pt.label, 'icon_url', pt.icon_url) AS t_obj
            FROM program_technologies pt
            WHERE pt.program_id = p.id
          ) sub_t
        ),
        '[]'::json
      ) AS technologies,
      COALESCE(
        (
          SELECT json_agg(ped.domain_key ORDER BY ped.domain_key)
          FROM program_enquiry_domains ped
          WHERE ped.program_id = p.id
        ),
        '[]'::json
      ) AS domain_keys,
      COALESCE(
        (
          SELECT json_agg(psa.old_slug ORDER BY psa.old_slug)
          FROM program_slug_aliases psa
          WHERE psa.program_id = p.id
        ),
        '[]'::json
      ) AS aliases
    FROM programs p
    WHERE p.is_published = TRUE
    ORDER BY p.is_popular DESC, p.created_at ASC
  `)
    ),
    getGlobalShowCoursePrices(),
  ]);

  return rows.map((row) => {
    const aliases = Array.isArray(row.aliases)
      ? row.aliases.map((a: any) => String(a))
      : [];
    const resolvedImage = resolveCourseImageForProgram({
      id: String(row.id),
      slug: String(row.slug),
      title: row.title ? String(row.title) : null,
      card_image_url: row.card_image_url ? String(row.card_image_url) : null,
      aliases,
    });
    const pricing = sanitizePublicProgramPricing(row, globalShowPrices);

    return {
      id: String(row.id),
      slug: String(row.slug),
      title: String(row.title),
      subtitle: row.subtitle ? String(row.subtitle) : null,
      description: row.description ? String(row.description) : null,
      category: row.category ? String(row.category) : null,
      duration_weeks: Number(row.duration_weeks),
      batch_mode: (row.batch_mode || "offline") as "online" | "offline" | "hybrid",
      location: row.location ? String(row.location) : null,
      cohort_start: row.cohort_start
        ? new Date(row.cohort_start as string).toISOString()
        : null,
      card_image_url: resolvedImage.url,
      is_popular: Boolean(row.is_popular),
      price_visible: pricing.price_visible,
      can_enroll: pricing.can_enroll,
      ...(pricing.price_visible
        ? {
            base_price: pricing.base_price,
            discounted_price: pricing.discounted_price,
          }
        : {}),
      technologies: Array.isArray(row.technologies)
        ? row.technologies.map((t: any) => ({
            label: String(t.label ?? ""),
            icon_url: t.icon_url ? String(t.icon_url) : null,
          }))
        : [],
      domain_keys: Array.isArray(row.domain_keys)
        ? row.domain_keys.map((d: any) => String(d))
        : [],
      syllabus: resolveSyllabusForProgram({
        id: String(row.id),
        slug: String(row.slug),
        title: row.title ? String(row.title) : null,
        syllabus_url: row.syllabus_url ? String(row.syllabus_url) : null,
        aliases,
      }),
    };
  });
}

/**
 * Search active colleges: ranks name-prefix matches first, and only includes
 * alias/city-only matches when fewer than 5 name-prefix matches exist.
 */
export async function searchEnquiryColleges(
  query: string,
  limit = 15
): Promise<CollegeLookupItem[]> {
  const safeLimit = Math.min(20, Math.max(1, limit));
  const rawLower = query.trim().toLowerCase();
  const normLower = normalizeLookupQuery(query);
  if (rawLower.length < 2 && normLower.length < 2) {
    return [];
  }

  const normKey = normLower || rawLower;
  const rawPrefix = `${escapeLikePrefix(rawLower)}%`;
  const normPrefix = `${escapeLikePrefix(normKey)}%`;

  const rows = await withPreConnectRetry("GET /api/enquiry/colleges preconnect", () =>
    withReadRetry("GET /api/enquiry/colleges", () => sql`
    WITH name_matches AS (
      SELECT
        id,
        name,
        city,
        CASE
          WHEN LOWER(normalized_name) = ${normKey} THEN 0
          WHEN LOWER(normalized_name) LIKE ${normPrefix} ESCAPE '\' THEN 1
          ELSE 2
        END AS rank_score
      FROM colleges
      WHERE is_active = TRUE
        AND (
          LOWER(name) LIKE ${rawPrefix} ESCAPE '\'
          OR LOWER(normalized_name) LIKE ${normPrefix} ESCAPE '\'
        )
      ORDER BY rank_score ASC, name ASC, city ASC
      LIMIT ${safeLimit}
    ),
    alias_matches AS (
      SELECT
        id,
        name,
        city,
        CASE
          WHEN LOWER(city) LIKE ${rawPrefix} ESCAPE '\' THEN 3
          ELSE 4
        END AS rank_score
      FROM colleges
      WHERE is_active = TRUE
        AND (SELECT COUNT(*) FROM name_matches) < 5
        AND id NOT IN (SELECT id FROM name_matches)
        AND (
          LOWER(city) LIKE ${rawPrefix} ESCAPE '\'
          OR normalized_aliases @> ARRAY[${normKey}]::text[]
          OR EXISTS (
            SELECT 1
            FROM unnest(normalized_aliases) AS a
            WHERE LOWER(a) LIKE ${normPrefix} ESCAPE '\'
          )
        )
      ORDER BY rank_score ASC, name ASC, city ASC
      LIMIT ${safeLimit}
    )
    SELECT id, name, city
    FROM (
      SELECT * FROM name_matches
      UNION ALL
      SELECT * FROM alias_matches
    ) combined
    ORDER BY rank_score ASC, name ASC, city ASC
    LIMIT ${safeLimit}
  `)
  );

  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    city: String(r.city),
  }));
}

/**
 * Search active Indian cities: ranks name-prefix matches first, and only includes
 * alias-only matches when fewer than 5 name-prefix matches exist.
 */
export async function searchEnquiryCities(
  query: string,
  limit = 15
): Promise<CityLookupItem[]> {
  const safeLimit = Math.min(20, Math.max(1, limit));
  const rawLower = query.trim().toLowerCase();
  const normLower = normalizeLookupQuery(query);
  if (rawLower.length < 2 && normLower.length < 2) {
    return [];
  }

  const normKey = normLower || rawLower;
  const rawPrefix = `${escapeLikePrefix(rawLower)}%`;
  const normPrefix = `${escapeLikePrefix(normKey)}%`;

  const rows = await withPreConnectRetry("GET /api/enquiry/cities preconnect", () =>
    withReadRetry("GET /api/enquiry/cities", () => sql`
    WITH name_matches AS (
      SELECT
        id,
        name,
        state_name,
        state_code,
        CASE
          WHEN LOWER(normalized_name) = ${normKey} THEN 0
          WHEN LOWER(normalized_name) LIKE ${normPrefix} ESCAPE '\' THEN 1
          ELSE 2
        END AS rank_score
      FROM cities
      WHERE is_active = TRUE
        AND (
          LOWER(name) LIKE ${rawPrefix} ESCAPE '\'
          OR LOWER(normalized_name) LIKE ${normPrefix} ESCAPE '\'
        )
      ORDER BY
        rank_score ASC,
        CASE WHEN state_code = 'MH' THEN 0 ELSE 1 END,
        name ASC,
        state_name ASC
      LIMIT ${safeLimit}
    ),
    alias_matches AS (
      SELECT
        id,
        name,
        state_name,
        state_code,
        CASE
          WHEN normalized_aliases @> ARRAY[${normKey}]::text[] THEN 3
          ELSE 4
        END AS rank_score
      FROM cities
      WHERE is_active = TRUE
        AND (SELECT COUNT(*) FROM name_matches) < 5
        AND id NOT IN (SELECT id FROM name_matches)
        AND (
          normalized_aliases @> ARRAY[${normKey}]::text[]
          OR EXISTS (
            SELECT 1
            FROM unnest(normalized_aliases) AS a
            WHERE LOWER(a) LIKE ${normPrefix} ESCAPE '\'
          )
        )
      ORDER BY
        rank_score ASC,
        CASE WHEN state_code = 'MH' THEN 0 ELSE 1 END,
        name ASC,
        state_name ASC
      LIMIT ${safeLimit}
    )
    SELECT id, name, state_name, state_code
    FROM (
      SELECT * FROM name_matches
      UNION ALL
      SELECT * FROM alias_matches
    ) combined
    ORDER BY
      rank_score ASC,
      CASE WHEN state_code = 'MH' THEN 0 ELSE 1 END,
      name ASC,
      state_name ASC
    LIMIT ${safeLimit}
  `)
  );

  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    state: String(r.state_name),
    stateCode: String(r.state_code),
  }));
}

export type SubmitEnquiryResult =
  | { ok: true; id: string }
  | { ok: false; code: "INVALID_CITY" | "INVALID_COLLEGE"; message: string };

/**
 * Persist or deduplicate an enquiry submission. Uses pre-connect DNS retry
 * (ENOTFOUND/EAI_AGAIN/ECONNREFUSED only) so transient Windows/local DNS hiccups
 * recover without risking duplicate writes after a request reaches Postgres.
 */
export async function submitEnquiry(
  payload: NormalizedEnquiryPayload,
  meta: { ipHash: string | null; userAgent: string | null }
): Promise<SubmitEnquiryResult> {
  const cityRows = await withReadRetry("POST /api/enquiry city-lookup", () => sql`
    SELECT id, name, state_name
    FROM cities
    WHERE id = ${payload.cityId}::uuid
      AND is_active = TRUE
    LIMIT 1
  `);

  const cityRow = cityRows[0];
  if (!cityRow) {
    return {
      ok: false,
      code: "INVALID_CITY",
      message: "Selected city was not found. Please select a valid city.",
    };
  }

  if (payload.collegeId) {
    const collegeRows = await withReadRetry("POST /api/enquiry college-lookup", () => sql`
      SELECT id
      FROM colleges
      WHERE id = ${payload.collegeId}::uuid
        AND is_active = TRUE
      LIMIT 1
    `);
    if (!collegeRows[0]) {
      return {
        ok: false,
        code: "INVALID_COLLEGE",
        message: "Selected college was not found. Please pick from the list or select Other College.",
      };
    }
  }

  const dupRows = await withReadRetry("POST /api/enquiry dedup-lookup", () => sql`
    SELECT id
    FROM enquiries
    WHERE last_submitted_at >= NOW() - INTERVAL '24 hours'
      AND (
        LOWER(email) = ${payload.email}
        OR (
          phone_e164 = ${payload.phoneE164}
          AND LOWER(full_name) = ${payload.fullName.toLowerCase()}
        )
      )
    ORDER BY last_submitted_at DESC
    LIMIT 1
  `);

  if (dupRows[0]) {
    const updated = await withPreConnectRetry("POST /api/enquiry dedup-update", () => sql`
      UPDATE enquiries
      SET
        submission_count = submission_count + 1,
        last_submitted_at = NOW()
      WHERE id = ${String(dupRows[0].id)}::uuid
      RETURNING id
    `);
    return { ok: true, id: String(updated[0].id) };
  }

  const inserted = await withPreConnectRetry("POST /api/enquiry insert", () => sql`
    INSERT INTO enquiries (
      full_name,
      email,
      phone_country_code,
      phone_national,
      phone_e164,
      whatsapp_country_code,
      whatsapp_national,
      whatsapp_e164,
      whatsapp_same_as_phone,
      enquiry_type,
      interest_domain,
      other_interest,
      college_id,
      other_college_name,
      city_id,
      city_name,
      state_name,
      academic_year,
      education_type,
      other_education_type,
      recommended_program_id,
      consent_given_at,
      utm_source,
      utm_medium,
      utm_campaign,
      ip_hash,
      user_agent
    )
    VALUES (
      ${payload.fullName},
      ${payload.email},
      ${payload.phoneCountryCode},
      ${payload.phoneNational},
      ${payload.phoneE164},
      ${payload.whatsappCountryCode},
      ${payload.whatsappNational},
      ${payload.whatsappE164},
      ${payload.whatsappSameAsPhone},
      ${payload.enquiryType},
      ${payload.interestDomain},
      ${payload.otherInterest},
      ${payload.collegeId},
      ${payload.otherCollegeName},
      ${String(cityRow.id)},
      ${String(cityRow.name)},
      ${String(cityRow.state_name)},
      ${payload.academicYear},
      ${payload.educationType},
      ${payload.otherEducationType},
      ${null},
      NOW(),
      ${payload.utmSource},
      ${payload.utmMedium},
      ${payload.utmCampaign},
      ${meta.ipHash},
      ${meta.userAgent ? meta.userAgent.slice(0, 300) : null}
    )
    RETURNING id
  `);

  return { ok: true, id: String(inserted[0].id) };
}

export interface AdminEnquiriesQuery {
  q?: string;
  type?: string;
  domain?: string;
  status?: string;
  sort?: "newest" | "oldest" | "last_submitted";
  page?: number;
  pageSize?: number;
}

export async function getAdminEnquiries(params: AdminEnquiriesQuery = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(params.pageSize) || 20));
  const offset = (page - 1) * pageSize;
  const q = (params.q || "").trim();
  const qLower = q.toLowerCase();
  const qContains = `%${escapeLikePrefix(qLower)}%`;
  const type = (params.type || "all").trim();
  const domain = (params.domain || "all").trim();
  const status = (params.status || "all").trim();
  const sort = params.sort || "newest";

  const [rows, countRows] = await withReadRetry("GET /api/admin/enquiries", () =>
    Promise.all([
      sql`
        SELECT
          e.id,
          e.full_name,
          e.email,
          e.phone_e164,
          e.whatsapp_e164,
          e.whatsapp_same_as_phone,
          e.enquiry_type,
          e.interest_domain,
          e.other_interest,
          e.college_id,
          COALESCE(c.name, e.other_college_name) AS college_name,
          e.city_id,
          e.city_name,
          e.state_name,
          e.academic_year,
          e.education_type,
          e.other_education_type,
          e.recommended_program_id,
          e.status,
          e.submission_count,
          e.last_submitted_at,
          e.created_at,
          e.updated_at
        FROM enquiries e
        LEFT JOIN colleges c ON c.id = e.college_id
        WHERE (
          ${q === ""}
          OR LOWER(e.full_name) LIKE ${qContains} ESCAPE '\'
          OR LOWER(e.email) LIKE ${qContains} ESCAPE '\'
          OR e.phone_e164 LIKE ${qContains} ESCAPE '\'
          OR LOWER(COALESCE(c.name, e.other_college_name, '')) LIKE ${qContains} ESCAPE '\'
          OR LOWER(e.city_name) LIKE ${qContains} ESCAPE '\'
        )
          AND (${type === "all"} OR e.enquiry_type = ${type})
          AND (${domain === "all"} OR e.interest_domain = ${domain})
          AND (${status === "all"} OR e.status = ${status})
        ORDER BY
          CASE WHEN ${sort === "oldest"} THEN EXTRACT(EPOCH FROM e.created_at) END ASC,
          CASE WHEN ${sort === "last_submitted"} THEN EXTRACT(EPOCH FROM e.last_submitted_at) END DESC,
          CASE WHEN ${sort !== "oldest" && sort !== "last_submitted"} THEN EXTRACT(EPOCH FROM e.created_at) END DESC
        LIMIT ${pageSize} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*)::int AS total
        FROM enquiries e
        LEFT JOIN colleges c ON c.id = e.college_id
        WHERE (
          ${q === ""}
          OR LOWER(e.full_name) LIKE ${qContains} ESCAPE '\'
          OR LOWER(e.email) LIKE ${qContains} ESCAPE '\'
          OR e.phone_e164 LIKE ${qContains} ESCAPE '\'
          OR LOWER(COALESCE(c.name, e.other_college_name, '')) LIKE ${qContains} ESCAPE '\'
          OR LOWER(e.city_name) LIKE ${qContains} ESCAPE '\'
        )
          AND (${type === "all"} OR e.enquiry_type = ${type})
          AND (${domain === "all"} OR e.interest_domain = ${domain})
          AND (${status === "all"} OR e.status = ${status})
      `,
    ])
  );

  const total = Number(countRows[0]?.total ?? 0);

  return {
    enquiries: rows,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function getAdminEnquiryById(id: string) {
  const rows = await withReadRetry("GET /api/admin/enquiries/[id]", () => sql`
    SELECT
      e.id,
      e.full_name,
      e.email,
      e.phone_country_code,
      e.phone_national,
      e.phone_e164,
      e.whatsapp_country_code,
      e.whatsapp_national,
      e.whatsapp_e164,
      e.whatsapp_same_as_phone,
      e.enquiry_type,
      e.interest_domain,
      e.other_interest,
      e.college_id,
      c.name AS listed_college_name,
      c.city AS listed_college_city,
      c.institution_type AS listed_college_type,
      e.other_college_name,
      COALESCE(c.name, e.other_college_name) AS college_name,
      e.city_id,
      e.city_name,
      e.state_name,
      e.academic_year,
      e.education_type,
      e.other_education_type,
      e.recommended_program_id,
      p.title AS recommended_program_title,
      p.slug AS recommended_program_slug,
      e.status,
      e.admin_notes,
      e.consent_given_at,
      e.utm_source,
      e.utm_medium,
      e.utm_campaign,
      e.submission_count,
      e.last_submitted_at,
      e.created_at,
      e.updated_at
    FROM enquiries e
    LEFT JOIN colleges c ON c.id = e.college_id
    LEFT JOIN programs p ON p.id = e.recommended_program_id
    WHERE e.id = ${id}::uuid
    LIMIT 1
  `);

  return rows[0] ?? null;
}

export async function updateAdminEnquiry(params: {
  id: string;
  adminId: string;
  status?: EnquiryStatus;
  adminNotes?: string | null;
  testTag?: string;
}) {
  const existingRows = await sql`
    SELECT id, status, admin_notes
    FROM enquiries
    WHERE id = ${params.id}::uuid
    LIMIT 1
  `;

  const existing = existingRows[0];
  if (!existing) {
    return null;
  }

  const nextStatus = params.status ?? (existing.status as EnquiryStatus);
  const nextNotes =
    params.adminNotes !== undefined ? params.adminNotes : (existing.admin_notes as string | null);

  const updatedRows = await sql`
    UPDATE enquiries
    SET
      status = ${nextStatus},
      admin_notes = ${nextNotes}
    WHERE id = ${params.id}::uuid
    RETURNING
      id,
      status,
      admin_notes,
      updated_at
  `;

  const updated = updatedRows[0];

  const auditMetadata: Record<string, unknown> = {
    previous_status: existing.status,
    next_status: nextStatus,
    notes_updated: params.adminNotes !== undefined,
  };
  if (params.testTag) {
    auditMetadata.test_tag = params.testTag;
  }

  const auditRows = await sql`
    INSERT INTO admin_audit_log (
      admin_id,
      action,
      entity_type,
      entity_id,
      metadata
    )
    VALUES (
      ${params.adminId}::uuid,
      'enquiry.update',
      'enquiry',
      ${params.id}::uuid,
      ${JSON.stringify(auditMetadata)}::jsonb
    )
    RETURNING id
  `;

  return {
    ...updated,
    auditLogId: String(auditRows[0].id),
  };
}
