import {
  getOptionLabel,
  INTEREST_DOMAIN_OPTIONS,
  MAPPABLE_INTEREST_DOMAINS,
  type EnquiryType,
  type InterestDomain,
  type MappableInterestDomain,
} from "@/constants/enquiry";
import type { PublicEnquiryCourse } from "@/services/enquiry.service";

export interface PrioritizedEnquiryCourse {
  course: PublicEnquiryCourse;
  recommended: boolean;
}

export type PrioritizationMode =
  | "prioritized"
  | "no_exact_match"
  | "internship_browse"
  | "neutral";

export interface PrioritizedCoursesResult {
  orderedCourses: PrioritizedEnquiryCourse[];
  recommendedCount: number;
  mode: PrioritizationMode;
  selectedDomainLabel: string;
}

const DOMAIN_STRUCTURED_PATTERNS: Record<MappableInterestDomain, RegExp[]> = {
  "full-stack": [
    /\bfull[\s_-]*stack\b/i,
    /\bpython[\s_-]*full[\s_-]*stack\b/i,
  ],
  "java-full-stack": [/\bjava[\s_-]*full[\s_-]*stack\b/i],
  "web-development": [/\bweb[\s_-]*dev(?:elopment)?\b/i],
  "data-science": [/\bdata[\s_-]*science\b/i],
  "data-engineering": [/\bdata[\s_-]*engineering\b/i],
  "ai-ml": [
    /\bai[\s/_-]*ml\b/i,
    /\bartificial[\s_-]*intelligence\b/i,
    /\bmachine[\s_-]*learning\b/i,
  ],
  "ui-ux-design": [/\bui[\s/_-]*ux(?:\s*design)?\b/i],
};

function normalizeMappableDomain(
  domain: InterestDomain | ""
): MappableInterestDomain | null {
  if (domain === "python-full-stack") return "full-stack";
  if ((MAPPABLE_INTEREST_DOMAINS as readonly string[]).includes(domain)) {
    return domain as MappableInterestDomain;
  }
  return null;
}

/**
 * Matches a course cleanly using its explicit `program_enquiry_domains`
 * mappings first, falling back to structured category/slug normalization only
 * when no domain mappings are configured yet on that course.
 */
export function matchesCourseDomain(
  course: PublicEnquiryCourse,
  domain: MappableInterestDomain
): boolean {
  const normalizedDomain =
    (domain as string) === "python-full-stack" ? "full-stack" : domain;
  const mappedKeys = Array.isArray(course.domain_keys)
    ? course.domain_keys
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean)
        .map((k) => (k === "python-full-stack" ? "full-stack" : k))
    : [];

  if (mappedKeys.length > 0) {
    return mappedKeys.includes(normalizedDomain);
  }

  const patterns = DOMAIN_STRUCTURED_PATTERNS[normalizedDomain] || [];
  const structuredFields = [course.slug, course.category || ""]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(" ");

  return patterns.some((re) => re.test(structuredFields));
}

/**
 * Applies the 5 enquiry prioritization cases deterministically without
 * duplicating or hiding any active course.
 */
export function prioritizeEnquiryCourses(
  courses: PublicEnquiryCourse[],
  enquiryType: EnquiryType | "",
  interestDomain: InterestDomain | ""
): PrioritizedCoursesResult {
  const selectedDomainLabel = interestDomain
    ? getOptionLabel(INTEREST_DOMAIN_OPTIONS, interestDomain)
    : "";

  // Case 3: Internship — never prioritize training courses as recommended
  if (enquiryType === "internship") {
    return {
      orderedCourses: courses.map((course) => ({ course, recommended: false })),
      recommendedCount: 0,
      mode: "internship_browse",
      selectedDomainLabel,
    };
  }

  // Case 4 & Case 5: Exploring / Not Sure / Other / Unselected -> neutral display
  const targetDomain = normalizeMappableDomain(interestDomain);
  const shouldPrioritize =
    (enquiryType === "training" || enquiryType === "both") &&
    targetDomain !== null;

  if (!shouldPrioritize) {
    return {
      orderedCourses: courses.map((course) => ({ course, recommended: false })),
      recommendedCount: 0,
      mode: "neutral",
      selectedDomainLabel,
    };
  }

  // Case 1 & Case 2: Partition into matching (first) and remaining (after)
  const matched: PrioritizedEnquiryCourse[] = [];
  const remaining: PrioritizedEnquiryCourse[] = [];

  for (const course of courses) {
    if (matchesCourseDomain(course, targetDomain)) {
      matched.push({ course, recommended: true });
    } else {
      remaining.push({ course, recommended: false });
    }
  }

  if (matched.length === 0) {
    return {
      orderedCourses: remaining,
      recommendedCount: 0,
      mode: "no_exact_match",
      selectedDomainLabel,
    };
  }

  return {
    orderedCourses: [...matched, ...remaining],
    recommendedCount: matched.length,
    mode: "prioritized",
    selectedDomainLabel,
  };
}
