import { Pool } from "@neondatabase/serverless";
import { sql } from "@/lib/db";

export interface SuccessStoryRecord {
  id: string;
  name: string;
  role_title: string;
  company: string | null;
  program_id: string | null;
  program_title: string | null;
  program_slug: string | null;
  quote: string;
  image_url: string;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CreateSuccessStoryInput {
  name: string;
  role_title: string;
  company?: string | null;
  program_id?: string | null;
  quote: string;
  image_url: string;
  is_published?: boolean;
  sort_order?: number;
}

export async function getAdminSuccessStories(): Promise<SuccessStoryRecord[]> {
  const rows = await sql`
    SELECT
      s.id,
      s.name,
      s.role_title,
      s.company,
      s.program_id,
      p.title AS program_title,
      p.slug AS program_slug,
      s.quote,
      s.image_url,
      s.is_published,
      s.sort_order,
      s.created_at,
      s.updated_at
    FROM success_stories s
    LEFT JOIN programs p ON p.id = s.program_id
    ORDER BY s.sort_order ASC, s.created_at DESC
  `;
  return rows as SuccessStoryRecord[];
}

export async function getPublishedSuccessStories(): Promise<
  SuccessStoryRecord[]
> {
  const rows = await sql`
    SELECT
      s.id,
      s.name,
      s.role_title,
      s.company,
      s.program_id,
      p.title AS program_title,
      p.slug AS program_slug,
      s.quote,
      s.image_url,
      s.is_published,
      s.sort_order,
      s.created_at,
      s.updated_at
    FROM success_stories s
    LEFT JOIN programs p ON p.id = s.program_id
    WHERE s.is_published = TRUE
    ORDER BY s.sort_order ASC, s.created_at DESC
  `;
  return rows as SuccessStoryRecord[];
}

export async function getSuccessStoryById(
  id: string
): Promise<SuccessStoryRecord | null> {
  const rows = await sql`
    SELECT
      s.id,
      s.name,
      s.role_title,
      s.company,
      s.program_id,
      p.title AS program_title,
      p.slug AS program_slug,
      s.quote,
      s.image_url,
      s.is_published,
      s.sort_order,
      s.created_at,
      s.updated_at
    FROM success_stories s
    LEFT JOIN programs p ON p.id = s.program_id
    WHERE s.id = ${id}
    LIMIT 1
  `;
  return (rows[0] as SuccessStoryRecord | undefined) ?? null;
}

export async function createSuccessStory(
  input: CreateSuccessStoryInput
): Promise<SuccessStoryRecord> {
  let sortOrder = input.sort_order;
  if (sortOrder === undefined) {
    const maxRows = await sql`
      SELECT COALESCE(MAX(sort_order), -1)::int AS max_order
      FROM success_stories
    `;
    sortOrder = Number(maxRows[0]?.max_order ?? -1) + 1;
  }

  const rows = await sql`
    INSERT INTO success_stories (
      name,
      role_title,
      company,
      program_id,
      quote,
      image_url,
      is_published,
      sort_order
    )
    VALUES (
      ${input.name},
      ${input.role_title},
      ${input.company ?? null},
      ${input.program_id ?? null},
      ${input.quote},
      ${input.image_url},
      ${input.is_published ?? true},
      ${sortOrder}
    )
    RETURNING id
  `;

  const created = await getSuccessStoryById(String(rows[0].id));
  if (!created) {
    throw new Error("Failed to reload created success story.");
  }
  return created;
}

export async function updateSuccessStory(
  id: string,
  input: Partial<CreateSuccessStoryInput>
): Promise<SuccessStoryRecord | null> {
  const existing = await getSuccessStoryById(id);
  if (!existing) return null;

  await sql`
    UPDATE success_stories
    SET
      name = ${input.name !== undefined ? input.name : existing.name},
      role_title = ${input.role_title !== undefined ? input.role_title : existing.role_title},
      company = ${input.company !== undefined ? input.company : existing.company},
      program_id = ${input.program_id !== undefined ? input.program_id : existing.program_id},
      quote = ${input.quote !== undefined ? input.quote : existing.quote},
      image_url = ${input.image_url !== undefined ? input.image_url : existing.image_url},
      is_published = ${input.is_published !== undefined ? input.is_published : existing.is_published},
      sort_order = ${input.sort_order !== undefined ? input.sort_order : existing.sort_order}
    WHERE id = ${id}
  `;

  return await getSuccessStoryById(id);
}

export async function reorderSuccessStory(
  id: string,
  direction: "up" | "down"
): Promise<SuccessStoryRecord[]> {
  const dbUrl = process.env.NEON_DATABASE_URL || "";
  if (!dbUrl) {
    throw new Error("Database connection string not configured.");
  }

  const pool = new Pool({ connectionString: dbUrl });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const listRes = await client.query(
      `SELECT id FROM success_stories ORDER BY sort_order ASC, created_at DESC FOR UPDATE`
    );
    const ids: string[] = listRes.rows.map((r: { id: string }) => r.id);
    const idx = ids.indexOf(id);
    if (idx === -1) {
      throw new Error("Success story not found.");
    }

    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx >= 0 && swapIdx < ids.length) {
      const tmp = ids[idx];
      ids[idx] = ids[swapIdx];
      ids[swapIdx] = tmp;

      for (let i = 0; i < ids.length; i++) {
        await client.query(
          `UPDATE success_stories SET sort_order = $1 WHERE id = $2`,
          [i, ids[i]]
        );
      }
    }

    await client.query("COMMIT");
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {}
    throw err;
  } finally {
    client.release();
    await pool.end();
  }

  return await getAdminSuccessStories();
}

export async function deleteSuccessStory(id: string): Promise<boolean> {
  const rows = await sql`
    DELETE FROM success_stories
    WHERE id = ${id}
    RETURNING id
  `;
  return rows.length > 0;
}
