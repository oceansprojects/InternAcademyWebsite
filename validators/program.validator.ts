import { z } from "zod";
import { validateSyllabusUrl } from "@/lib/syllabus";

export const SYLLABUS_SOURCE_VALUES = ["none", "url", "local"] as const;
export type SyllabusSource = (typeof SYLLABUS_SOURCE_VALUES)[number];

const optionalCleanString = z
  .string()
  .nullish()
  .transform((v) => {
    if (typeof v !== "string") return undefined;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  });

export const programPayloadSchema = z
  .object({
    slug: z
      .string({ error: "Slug is required." })
      .trim()
      .toLowerCase()
      .min(2, "Slug must be at least 2 characters.")
      .max(160, "Slug must be at most 160 characters.")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug can only contain lowercase letters, numbers, and single hyphens."
      ),

    title: z
      .string({ error: "Program title is required." })
      .trim()
      .min(2, "Program title must be at least 2 characters.")
      .max(180, "Program title must be at most 180 characters."),

    subtitle: optionalCleanString,
    category: optionalCleanString,

    duration_weeks: z.coerce
      .number({ error: "Duration is required." })
      .int("Duration must be a whole number of weeks.")
      .min(1, "Duration must be at least 1 week.")
      .max(104, "Duration must be at most 104 weeks."),

    batch_mode: z.enum(["offline", "online", "hybrid"], {
      error: "Batch mode must be offline, online, or hybrid.",
    }),

    schedule: optionalCleanString,
    location: optionalCleanString,

    base_price: z.coerce
      .number({ error: "Base price must be a number." })
      .int("Base price must be a whole INR amount.")
      .min(0, "Base price cannot be negative."),

    discounted_price: z.coerce
      .number({ error: "Discounted price must be a number." })
      .int("Discounted price must be a whole INR amount.")
      .min(0, "Discounted price cannot be negative."),

    syllabus_url: z
      .string()
      .nullish()
      .transform((v) => (typeof v === "string" ? v.trim() : "")),

    syllabus_source: z.enum(SYLLABUS_SOURCE_VALUES).optional(),

    demo_video_url: optionalCleanString,
    demo_video_duration_mins: z.coerce
      .number()
      .int()
      .min(0)
      .max(600)
      .optional()
      .default(0),
    demo_video_description: optionalCleanString,
    card_image_url: optionalCleanString,
    show_price: z.boolean().nullable().optional(),

    meta_title: optionalCleanString,
    meta_description: optionalCleanString,

    is_published: z.boolean().optional().default(false),
    is_popular: z.boolean().optional().default(false),

    cohort_start: optionalCleanString,
  })
  .superRefine((data, ctx) => {
    if (data.discounted_price > data.base_price) {
      ctx.addIssue({
        code: "custom",
        path: ["discounted_price"],
        message: "Discounted price cannot exceed base price.",
      });
    }

    if (data.syllabus_url === "#") {
      ctx.addIssue({
        code: "custom",
        path: ["syllabus_url"],
        message: "Placeholder '#' is not allowed. Leave blank or paste a valid URL.",
      });
    } else if (data.syllabus_url) {
      const check = validateSyllabusUrl(data.syllabus_url);
      if (!check.valid) {
        ctx.addIssue({
          code: "custom",
          path: ["syllabus_url"],
          message: check.error || "Invalid syllabus URL.",
        });
      }
    }
  });

export type ValidatedProgramInput = z.infer<typeof programPayloadSchema>;

export function extractProgramFieldErrors(
  error: z.ZodError
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : "_form";
    if (!out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}
