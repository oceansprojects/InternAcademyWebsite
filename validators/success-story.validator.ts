import { z } from "zod";

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidStoryImageUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s.startsWith("/images/")) {
    return !s.includes("..") && !/[\r\n]/.test(s);
  }
  try {
    const parsed = new URL(s);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const successStoryPayloadSchema = z.object({
  name: z
    .string({ error: "Student name is required." })
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(120, "Name must be at most 120 characters."),
  role_title: z
    .string({ error: "Role / offer title is required." })
    .trim()
    .min(2, "Role title must be at least 2 characters.")
    .max(160, "Role title must be at most 160 characters."),
  company: z
    .string()
    .nullish()
    .transform((v) => {
      if (typeof v !== "string") return null;
      const t = v.trim();
      return t.length > 0 ? t : null;
    }),
  program_id: z
    .string()
    .nullish()
    .transform((v) => {
      if (typeof v !== "string") return null;
      const t = v.trim();
      return t.length > 0 ? t : null;
    })
    .refine((v) => v === null || uuidRegex.test(v), {
      message: "Linked program must be a valid program ID.",
    }),
  quote: z
    .string({ error: "Quote is required." })
    .trim()
    .min(5, "Quote must be at least 5 characters.")
    .max(2000, "Quote must be at most 2000 characters."),
  image_url: z
    .string({ error: "Image URL or uploaded photo is required." })
    .trim()
    .min(1, "Image URL or uploaded photo is required.")
    .max(2048, "Image URL is too long.")
    .refine(isValidStoryImageUrl, {
      message:
        "Image URL must be an existing /images/... asset or an http(s) URL.",
    }),
  is_published: z.boolean().optional().default(true),
  sort_order: z.coerce.number().int().optional(),
});

export const successStoryPatchSchema = successStoryPayloadSchema.partial();

export const successStoryReorderSchema = z.object({
  id: z.string().regex(uuidRegex, "Valid story ID is required."),
  direction: z.enum(["up", "down"]),
});
