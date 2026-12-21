import { z } from "zod";

export function calculateReadTimeMinutes(content?: string | null): number {
  const words = String(content ?? "")
    .replace(/[#*_`>\-\[\]()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function normalizeBlogSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const cleanOptionalString = z
  .string()
  .nullable()
  .transform((v) => {
    if (typeof v !== "string") return null;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

const tagsSchema = z
  .union([z.array(z.string()), z.string(), z.null()])
  .transform((v) => {
    if (Array.isArray(v)) {
      return v.map((s) => String(s).trim()).filter(Boolean).slice(0, 12);
    }
    if (typeof v === "string") {
      return v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);
    }
    return [];
  });

const blogBaseFields = {
  title: z
    .string({ error: "Title is required." })
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(200, "Title must be at most 200 characters."),
  slug: z
    .string({ error: "Slug is required." })
    .trim()
    .transform(normalizeBlogSlug)
    .refine((s) => s.length >= 2 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s), {
      message: "Slug must contain lowercase letters, numbers, and hyphens.",
    }),
  excerpt: cleanOptionalString,
  content: cleanOptionalString,
  cover_image_url: cleanOptionalString,
  category: cleanOptionalString,
  author_name: cleanOptionalString,
  author_avatar_url: cleanOptionalString,
  tags: tagsSchema,
  meta_title: cleanOptionalString,
  meta_description: cleanOptionalString,
  read_time_mins: z.coerce.number().int().min(1).max(120).nullable(),
};

export const blogPayloadSchema = z.object({
  ...blogBaseFields,
  excerpt: cleanOptionalString.optional().default(null),
  content: cleanOptionalString.optional().default(null),
  cover_image_url: cleanOptionalString.optional().default(null),
  category: cleanOptionalString.optional().default(null),
  author_name: cleanOptionalString.optional().default(null),
  author_avatar_url: cleanOptionalString.optional().default(null),
  tags: tagsSchema.optional().default([]),
  meta_title: cleanOptionalString.optional().default(null),
  meta_description: cleanOptionalString.optional().default(null),
  read_time_mins: z.coerce.number().int().min(1).max(120).nullish(),
  is_featured: z.boolean().optional().default(false),
  status: z.enum(["draft", "published", "archived"]).optional().default("draft"),
});

export const blogPatchSchema = z
  .object({
    ...blogBaseFields,
    is_featured: z.boolean(),
    status: z.enum(["draft", "published", "archived"]),
  })
  .partial();
