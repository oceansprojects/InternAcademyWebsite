import { z } from "zod";
import {
  ACADEMIC_YEAR_VALUES,
  COUNTRY_CODES,
  EDUCATION_TYPE_VALUES,
  ENQUIRY_STATUS_VALUES,
  ENQUIRY_TYPE_VALUES,
  INTEREST_DOMAIN_VALUES,
} from "../constants/enquiry";
import { normalizePhone } from "../lib/phone";

const ALLOWED_COUNTRY_CODE_VALUES = COUNTRY_CODES.map((c) => c.code) as [
  string,
  ...string[]
];

/**
 * Trim text, strip control characters & simple HTML tags, collapse whitespace.
 */
export function sanitizeEnquiryText(value: string): string {
  return String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanOptionalText(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const clean = sanitizeEnquiryText(value);
  if (!clean) return null;
  return clean.slice(0, maxLen);
}

export const enquirySubmissionSchema = z
  .object({
    fullName: z
      .string({ error: "Full name is required." })
      .transform(sanitizeEnquiryText)
      .refine((v) => v.length >= 2 && v.length <= 80, {
        message: "Full name must be between 2 and 80 characters.",
      })
      .refine(
        (v) =>
          /^[\p{L}\p{M}\s.'\u2019-]+$/u.test(v) &&
          (v.match(/\p{L}/gu) || []).length >= 2,
        {
          message:
            "Enter a valid full name using letters, combining marks, spaces, periods, apostrophes, or hyphens.",
        }
      ),

    email: z
      .string({ error: "Email address is required." })
      .transform((v) => sanitizeEnquiryText(v).toLowerCase())
      .refine((v) => v.length <= 254, {
        message: "Email address is too long.",
      })
      .pipe(z.string().email({ message: "Enter a valid email address." })),

    phoneCountryCode: z.enum(ALLOWED_COUNTRY_CODE_VALUES, {
      error: "Select a valid country code.",
    }),

    phoneNumber: z
      .string({ error: "Phone number is required." })
      .transform(sanitizeEnquiryText)
      .refine((v) => v.length >= 5 && v.length <= 24, {
        message: "Enter a valid phone number.",
      }),

    whatsappSameAsPhone: z.boolean().default(false),

    whatsappCountryCode: z
      .enum(ALLOWED_COUNTRY_CODE_VALUES)
      .optional()
      .nullable(),

    whatsappNumber: z
      .string()
      .transform(sanitizeEnquiryText)
      .optional()
      .nullable(),

    enquiryType: z.enum(ENQUIRY_TYPE_VALUES, {
      error: "Please select what you are looking for.",
    }),

    interestDomain: z.enum(INTEREST_DOMAIN_VALUES, {
      error: "Please select your area of interest.",
    }),

    otherInterest: z.string().optional().nullable(),

    collegeId: z
      .string()
      .uuid({ message: "Invalid college selection." })
      .optional()
      .nullable(),

    otherCollegeName: z.string().optional().nullable(),

    cityId: z
      .string({ error: "Please choose your city or town." })
      .uuid({ message: "Invalid city selection." }),

    academicYear: z.enum(ACADEMIC_YEAR_VALUES, {
      error: "Please select your current academic year.",
    }),

    educationType: z.enum(EDUCATION_TYPE_VALUES, {
      error: "Please select your degree or qualification.",
    }),

    otherEducationType: z.string().optional().nullable(),

    consent: z.literal(true, {
      error: "Please accept the privacy consent to proceed.",
    }),

    honeypot: z.string().max(200).optional().nullable().default(""),

    formToken: z
      .string({ error: "Missing verification token. Please refresh the page." })
      .min(10, { message: "Missing verification token." })
      .max(1024),

    utmSource: z.string().max(120).optional().nullable(),
    utmMedium: z.string().max(120).optional().nullable(),
    utmCampaign: z.string().max(120).optional().nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const primaryPhone = normalizePhone(data.phoneCountryCode, data.phoneNumber);
    if (!primaryPhone.ok) {
      ctx.addIssue({
        code: "custom",
        path: ["phoneNumber"],
        message: primaryPhone.error,
      });
    }

    if (!data.whatsappSameAsPhone) {
      if (!data.whatsappCountryCode || !data.whatsappNumber) {
        ctx.addIssue({
          code: "custom",
          path: ["whatsappNumber"],
          message:
            "Enter your WhatsApp number or check 'Same as phone number'.",
        });
      } else {
        const waPhone = normalizePhone(
          data.whatsappCountryCode,
          data.whatsappNumber
        );
        if (!waPhone.ok) {
          ctx.addIssue({
            code: "custom",
            path: ["whatsappNumber"],
            message: waPhone.error,
          });
        }
      }
    }

    const otherInterestClean = cleanOptionalText(data.otherInterest, 100);
    if (data.interestDomain === "other") {
      if (!otherInterestClean || otherInterestClean.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["otherInterest"],
          message: "Please specify your area of interest (2 to 100 characters).",
        });
      }
    } else if (otherInterestClean !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["otherInterest"],
        message: "Other interest must only be provided when 'Other' domain is selected.",
      });
    }

    const otherCollegeClean = cleanOptionalText(data.otherCollegeName, 200);
    const hasCollegeId = Boolean(data.collegeId);
    const hasOtherCollege = otherCollegeClean !== null;
    if (hasCollegeId === hasOtherCollege) {
      ctx.addIssue({
        code: "custom",
        path: hasCollegeId ? ["otherCollegeName"] : ["collegeId"],
        message:
          "Choose either a listed college or enter 'Other College' name (not both).",
      });
    } else if (hasOtherCollege && otherCollegeClean.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["otherCollegeName"],
        message: "College name must be at least 2 characters.",
      });
    }

    const otherEduClean = cleanOptionalText(data.otherEducationType, 100);
    if (data.educationType === "other") {
      if (!otherEduClean || otherEduClean.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["otherEducationType"],
          message: "Please specify your degree or qualification (2 to 100 characters).",
        });
      }
    } else if (otherEduClean !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["otherEducationType"],
        message:
          "Other degree must only be provided when 'Other' qualification is selected.",
      });
    }
  });

export type EnquirySubmitInput = z.infer<typeof enquirySubmissionSchema>;

export interface NormalizedEnquiryPayload {
  fullName: string;
  email: string;
  phoneCountryCode: string;
  phoneNational: string;
  phoneE164: string;
  whatsappCountryCode: string;
  whatsappNational: string;
  whatsappE164: string;
  whatsappSameAsPhone: boolean;
  enquiryType: EnquirySubmitInput["enquiryType"];
  interestDomain: EnquirySubmitInput["interestDomain"];
  otherInterest: string | null;
  collegeId: string | null;
  otherCollegeName: string | null;
  cityId: string;
  academicYear: EnquirySubmitInput["academicYear"];
  educationType: EnquirySubmitInput["educationType"];
  otherEducationType: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

/**
 * Parse, validate, and compute server-derived normalised fields from client input.
 * Always recomputes normalised phone fields server-side.
 */
export function parseAndNormalizeEnquiry(raw: unknown):
  | {
      ok: true;
      isHoneypotTripped: boolean;
      formToken: string;
      data: NormalizedEnquiryPayload;
    }
  | {
      ok: false;
      errors: Array<{ field: string; message: string }>;
      message: string;
    } {
  const parsed = enquirySubmissionSchema.safeParse(raw);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => ({
      field: issue.path.join(".") || "form",
      message: issue.message,
    }));
    return {
      ok: false,
      errors,
      message: errors[0]?.message || "Please check the form fields.",
    };
  }

  const input = parsed.data;
  const primary = normalizePhone(input.phoneCountryCode, input.phoneNumber);
  if (!primary.ok) {
    return {
      ok: false,
      errors: [{ field: "phoneNumber", message: primary.error }],
      message: primary.error,
    };
  }

  const wa = input.whatsappSameAsPhone
    ? primary
    : normalizePhone(
        input.whatsappCountryCode || "",
        input.whatsappNumber || ""
      );
  if (!wa.ok) {
    return {
      ok: false,
      errors: [{ field: "whatsappNumber", message: wa.error }],
      message: wa.error,
    };
  }

  const honeypotVal = sanitizeEnquiryText(input.honeypot || "");

  return {
    ok: true,
    isHoneypotTripped: honeypotVal.length > 0,
    formToken: input.formToken,
    data: {
      fullName: input.fullName,
      email: input.email,
      phoneCountryCode: primary.countryCode,
      phoneNational: primary.national,
      phoneE164: primary.e164,
      whatsappCountryCode: wa.countryCode,
      whatsappNational: wa.national,
      whatsappE164: wa.e164,
      whatsappSameAsPhone: input.whatsappSameAsPhone,
      enquiryType: input.enquiryType,
      interestDomain: input.interestDomain,
      otherInterest:
        input.interestDomain === "other"
          ? cleanOptionalText(input.otherInterest, 100)
          : null,
      collegeId: input.collegeId ?? null,
      otherCollegeName: input.collegeId
        ? null
        : cleanOptionalText(input.otherCollegeName, 200),
      cityId: input.cityId,
      academicYear: input.academicYear,
      educationType: input.educationType,
      otherEducationType:
        input.educationType === "other"
          ? cleanOptionalText(input.otherEducationType, 100)
          : null,
      utmSource: cleanOptionalText(input.utmSource, 120),
      utmMedium: cleanOptionalText(input.utmMedium, 120),
      utmCampaign: cleanOptionalText(input.utmCampaign, 120),
    },
  };
}

export const lookupQuerySchema = z
  .object({
    q: z
      .string()
      .transform(sanitizeEnquiryText)
      .refine((v) => v.length >= 2 && v.length <= 80, {
        message: "Search query must be between 2 and 80 characters.",
      }),
    limit: z.coerce.number().int().min(1).max(20).default(15),
  })
  .strict();

export const adminEnquiryPatchSchema = z
  .object({
    status: z.enum(ENQUIRY_STATUS_VALUES).optional(),
    adminNotes: z
      .string()
      .max(2000)
      .transform(sanitizeEnquiryText)
      .nullable()
      .optional(),
  })
  .strict()
  .refine((v) => v.status !== undefined || v.adminNotes !== undefined, {
    message: "Provide at least status or adminNotes to update.",
  });
