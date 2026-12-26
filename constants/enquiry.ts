/**
 * Shared form enumerations and configuration constants for the /enquiry module.
 * Course data itself is NEVER hardcoded here — courses and domain mappings live in Postgres.
 */

export const ENQUIRY_TYPE_VALUES = [
  "internship",
  "training",
  "both",
  "exploring",
] as const;

export type EnquiryType = (typeof ENQUIRY_TYPE_VALUES)[number];

export const ENQUIRY_TYPE_OPTIONS: ReadonlyArray<{
  value: EnquiryType;
  label: string;
  description: string;
}> = [
  {
    value: "internship",
    label: "Internship",
    description: "Looking for hands-on internship roles and placement tracks",
  },
  {
    value: "training",
    label: "Training or Technical Course",
    description: "Looking for structured cohort training to build job-ready skills",
  },
  {
    value: "both",
    label: "Both Internship and Training",
    description: "Looking for practical training paired with internship experience",
  },
  {
    value: "exploring",
    label: "Just Exploring / Need Guidance",
    description: "Not sure yet and would like career or program guidance",
  },
];

/**
 * The 7 mappable technical domains that can be linked to programs in `program_enquiry_domains`.
 */
export const MAPPABLE_INTEREST_DOMAINS = [
  "mern-full-stack",
  "python-full-stack",
  "dsa",
  "web-development",
  "data-science",
  "data-engineering",
  "ai-ml",
  "ui-ux-design",
  "full-stack",
  "java-full-stack",
] as const;

export type MappableInterestDomain = (typeof MAPPABLE_INTEREST_DOMAINS)[number];

export const LEGACY_INTEREST_DOMAIN_VALUES = [] as const;

export const INTEREST_DOMAIN_VALUES = [
  ...MAPPABLE_INTEREST_DOMAINS,
  "not-sure",
  "other",
] as const;

export type InterestDomain = (typeof INTEREST_DOMAIN_VALUES)[number];

export const INTEREST_DOMAIN_OPTIONS: ReadonlyArray<{
  value: InterestDomain;
  label: string;
}> = [
  { value: "mern-full-stack", label: "Full Stack MERN" },
  { value: "python-full-stack", label: "Full Stack Python" },
  { value: "dsa", label: "DSA with Python, Java & C" },
  { value: "web-development", label: "Web Development" },
  { value: "data-science", label: "Data Science" },
  { value: "data-engineering", label: "Data Engineering" },
  { value: "ai-ml", label: "AI/ML" },
  { value: "ui-ux-design", label: "UI/UX Design" },
  { value: "not-sure", label: "Not Sure Yet / Need Guidance" },
  { value: "other", label: "Other" },
];

export const MAPPABLE_DOMAIN_OPTIONS: ReadonlyArray<{
  value: MappableInterestDomain;
  label: string;
}> = [
  { value: "mern-full-stack", label: "Full Stack MERN" },
  { value: "python-full-stack", label: "Full Stack Python" },
  { value: "dsa", label: "DSA with Python, Java & C" },
  { value: "web-development", label: "Web Development" },
  { value: "data-science", label: "Data Science" },
  { value: "data-engineering", label: "Data Engineering" },
  { value: "ai-ml", label: "AI/ML" },
  { value: "ui-ux-design", label: "UI/UX Design" },
  { value: "full-stack", label: "Full Stack Development (General)" },
  { value: "java-full-stack", label: "Java Full Stack Development" },
];

export const ACADEMIC_YEAR_VALUES = [
  "first",
  "second",
  "third",
  "fourth",
  "diploma",
] as const;

export type AcademicYear = (typeof ACADEMIC_YEAR_VALUES)[number];

export const ACADEMIC_YEAR_OPTIONS: ReadonlyArray<{
  value: AcademicYear;
  label: string;
}> = [
  { value: "first", label: "First Year" },
  { value: "second", label: "Second Year" },
  { value: "third", label: "Third Year" },
  { value: "fourth", label: "Fourth Year" },
  { value: "diploma", label: "Diploma" },
];

export const EDUCATION_TYPE_VALUES = [
  "btech",
  "be",
  "bsc",
  "bca",
  "bcs",
  "bcom",
  "diploma",
  "mtech",
  "me",
  "mca",
  "msc",
  "other",
] as const;

export type EducationType = (typeof EDUCATION_TYPE_VALUES)[number];

export const EDUCATION_TYPE_OPTIONS: ReadonlyArray<{
  value: EducationType;
  label: string;
}> = [
  { value: "btech", label: "B.Tech" },
  { value: "be", label: "B.E." },
  { value: "bsc", label: "B.Sc." },
  { value: "bca", label: "BCA" },
  { value: "bcs", label: "BCS" },
  { value: "bcom", label: "B.Com" },
  { value: "diploma", label: "Diploma" },
  { value: "mtech", label: "M.Tech" },
  { value: "me", label: "M.E." },
  { value: "mca", label: "MCA" },
  { value: "msc", label: "M.Sc." },
  { value: "other", label: "Other" },
];

export const ENQUIRY_STATUS_VALUES = [
  "new",
  "contacted",
  "in_progress",
  "converted",
  "closed",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUS_VALUES)[number];

export const ENQUIRY_STATUS_OPTIONS: ReadonlyArray<{
  value: EnquiryStatus;
  label: string;
}> = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "in_progress", label: "In Progress" },
  { value: "converted", label: "Converted" },
  { value: "closed", label: "Closed" },
];

export interface CountryCodeOption {
  code: string;
  country: string;
  iso: string;
}

export const DEFAULT_COUNTRY_CODE = "+91";

export const COUNTRY_CODES: ReadonlyArray<CountryCodeOption> = [
  { code: "+91", country: "India", iso: "IN" },
  { code: "+1", country: "United States / Canada", iso: "US" },
  { code: "+44", country: "United Kingdom", iso: "GB" },
  { code: "+971", country: "United Arab Emirates", iso: "AE" },
  { code: "+65", country: "Singapore", iso: "SG" },
  { code: "+61", country: "Australia", iso: "AU" },
  { code: "+49", country: "Germany", iso: "DE" },
  { code: "+33", country: "France", iso: "FR" },
  { code: "+81", country: "Japan", iso: "JP" },
  { code: "+977", country: "Nepal", iso: "NP" },
  { code: "+880", country: "Bangladesh", iso: "BD" },
  { code: "+94", country: "Sri Lanka", iso: "LK" },
  { code: "+966", country: "Saudi Arabia", iso: "SA" },
  { code: "+974", country: "Qatar", iso: "QA" },
];

export const ENQUIRY_PRIVACY_CONTACT_EMAIL = "info@internacademy.co.in";

export function getOptionLabel<T extends string>(
  options: ReadonlyArray<{ value: T; label: string }>,
  value: string | null | undefined
): string {
  if (!value) return "";
  if (value === "full-stack") {
    return (
      options.find((opt) => (opt.value as string) === "full-stack")?.label ??
      "Full Stack Development"
    );
  }
  if (value === "java-full-stack") {
    return (
      options.find((opt) => (opt.value as string) === "java-full-stack")?.label ??
      "Java Full Stack Development"
    );
  }
  return options.find((opt) => opt.value === value)?.label ?? value;
}
