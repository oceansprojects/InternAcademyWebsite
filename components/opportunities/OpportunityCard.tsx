"use client";

import Link from "next/link";
import { MapPin, Clock, Users, ArrowRight } from "lucide-react";
import type { Opportunity } from "@/types/company";

interface OpportunityCardProps {
  opportunity: Opportunity;
}

const BADGE_THEMES: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  internship: {
    label: "Internship",
    bg: "bg-[#D1FAE5]",
    text: "text-[#047857]",
  },
  full_time: {
    label: "Full-Time",
    bg: "bg-[#FDE68A]",
    text: "text-[#78350F]",
  },
  "full-time": {
    label: "Full-Time",
    bg: "bg-[#FDE68A]",
    text: "text-[#78350F]",
  },
  part_time: {
    label: "Part-Time",
    bg: "bg-[#E0E7FF]",
    text: "text-[#1E3A8A]",
  },
  "part-time": {
    label: "Part-Time",
    bg: "bg-[#E0E7FF]",
    text: "text-[#1E3A8A]",
  },
  contract: {
    label: "Contract",
    bg: "bg-[#FFEDD5]",
    text: "text-[#9A3412]",
  },
  freelance: {
    label: "Freelance",
    bg: "bg-[#E2E8F0]",
    text: "text-[#334155]",
  },
};

function getBadgeStyle(type?: string | null) {
  const normalized = type?.trim().toLowerCase();
  if (!normalized) {
    return {
      label: "Opportunity",
      bg: "bg-[#E2E8F0]",
      text: "text-[#334155]",
    };
  }
  if (BADGE_THEMES[normalized]) {
    return BADGE_THEMES[normalized];
  }
  const formatted = normalized
    .split(/[_-\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return {
    label: formatted,
    bg: "bg-[#E2E8F0]",
    text: "text-[#334155]",
  };
}

/**
 * Extracts the concise opening summary from the employer's existing description
 * before boilerplate section lists/URLs, without inventing details.
 */
function extractRoleSummary(
  description?: string | null,
  role?: string | null
): { text: string; isFallback: boolean } {
  const raw = description?.trim();
  if (!raw) {
    if (role?.trim()) {
      return { text: `Role focus: ${role.trim()}.`, isFallback: true };
    }
    return {
      text: "Full role overview and requirements are available in the opportunity details.",
      isFallback: true,
    };
  }

  const sectionSplit = raw.split(
    /\r?\n\s*\r?\n\s*(?:Responsibilities|Requirements|Must-haves|Nice-to-haves|Benefits|Apply(?:\s+here)?|Employer|In-person interviews)\s*:?/i
  );
  const lead = (sectionSplit[0]?.trim() || raw)
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\r?\n\s*[-•*]\s+/g, "; ")
    .replace(/\s+/g, " ")
    .trim();

  if (lead) {
    return { text: lead, isFallback: false };
  }

  const fallback = raw.replace(/\s+/g, " ").trim();
  return { text: fallback, isFallback: false };
}

const WORK_MODE_LABELS: Record<string, string> = {
  on_site: "On-Site",
  remote: "Remote",
  hybrid: "Hybrid",
};

export default function OpportunityCard({ opportunity }: OpportunityCardProps) {
  const badge = getBadgeStyle(opportunity.type);
  const companyName = opportunity.company_name?.trim() || "Partner Company";
  const summary = extractRoleSummary(opportunity.description, opportunity.role);
  const allSkills = Array.isArray(opportunity.tech_stack)
    ? Array.from(
        new Set(opportunity.tech_stack.map((s) => s.trim()).filter(Boolean))
      )
    : [];
  const visibleSkills = allSkills.slice(0, 4);
  const extraSkillsCount = Math.max(0, allSkills.length - 4);

  const workModeLabel = WORK_MODE_LABELS[opportunity.work_mode] || "On-Site";
  const experienceLabel = opportunity.years_experience
    ? `${opportunity.years_experience} yrs exp`
    : null;
  const openingsLabel =
    typeof opportunity.openings === "number" && opportunity.openings > 0
      ? `${opportunity.openings} opening${opportunity.openings === 1 ? "" : "s"}`
      : null;

  return (
    <div className="group relative h-full pt-8">
      {/* Stationary Top-Left Folder Tab Badge: stays fixed while the card lifts smoothly on hover */}
      <div
        className="absolute top-0 left-0 z-20 inline-flex items-center rounded-t-[14px] border border-b-0 border-[#E2E8F0] bg-[#FFFFFF] px-2.5 pt-[7px] pb-[7px] transition-colors duration-200 group-hover:border-[#CBD5E1]"
      >
        <span
          className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 font-sans text-[11px] font-bold uppercase tracking-wider leading-none ${badge.bg} ${badge.text}`}
        >
          {badge.label}
        </span>
      </div>

      <article className="relative z-10 flex h-full flex-col justify-between rounded-xl rounded-tl-none border border-[#E2E8F0] bg-[#FFFFFF] p-6 transform-gpu transition-[transform,border-color] duration-200 ease-out group-hover:-translate-y-1.5 group-hover:border-[#CBD5E1]">
        <div>
          {/* Company Name + Single-line Ellipsis Job Title */}
          <div>
            <p className="h-4 font-inter text-xs font-semibold uppercase tracking-wider leading-4 text-[#64748B] truncate">
              {companyName}
            </p>

            <h3
              title={opportunity.title}
              className="mt-1.5 h-[26px] font-sans text-[20px] sm:text-[21px] font-extrabold leading-[26px] tracking-[-0.02em] text-[#004aad] truncate group-hover:text-[#1769D2] transition-colors"
            >
              {opportunity.title}
            </h3>
          </div>

          {/* Role Overview (Fixed 3-line slot for vertical alignment across all cards) */}
          {/* <div className="mt-4">
            <p className="h-4 font-sans text-[11px] font-bold uppercase tracking-wider leading-4 text-[#64748B]">
              ROLE OVERVIEW
            </p>
            <p
              className={`mt-1.5 h-[63px] font-inter text-[13.5px] leading-[21px] line-clamp-3 overflow-hidden ${
                summary.isFallback ? "text-[#64748B]" : "text-[#334155]"
              }`}
            >
              {summary.text}
            </p>
          </div> */}

          {/* Key Skills (Fixed 2-row slot: max 4 chips + '+X more' badge when more exist) */}
          <div className="mt-4">
            <p className="h-4 font-sans text-[11px] font-bold uppercase tracking-wider leading-4 text-[#64748B]">
              KEY SKILLS
            </p>
            <div className="mt-2 h-[60px] overflow-hidden flex flex-wrap content-start gap-1.5">
              {visibleSkills.length > 0 ? (
                <>
                  {visibleSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex max-w-full items-center truncate rounded-md border border-[#E2E8F0] bg-[#F8F8F4] px-2.5 py-1 font-inter text-xs font-medium leading-4 text-[#172554]"
                    >
                      {skill}
                    </span>
                  ))}
                  {extraSkillsCount > 0 && (
                    <span className="inline-flex shrink-0 items-center rounded-md border border-[#CBD5E1] bg-[#EFF4FF] px-2.5 py-1 font-inter text-xs font-semibold leading-4 text-[#1769D2]">
                      +{extraSkillsCount} more
                    </span>
                  )}
                </>
              ) : (
                <span className="font-inter text-xs leading-5 text-[#94A3B8]">
                  No specific skills listed
                </span>
              )}
            </div>
          </div>

          {/* Work Mode, Experience & Openings */}
          <div className="mt-4 h-5 flex flex-nowrap items-center gap-x-3.5 overflow-hidden font-inter text-xs text-[#475569]">
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
              <MapPin className="size-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
              <span>{workModeLabel}</span>
            </span>

            {experienceLabel && (
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                <Clock className="size-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span>{experienceLabel}</span>
              </span>
            )}

            {openingsLabel && (
              <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap">
                <Users className="size-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span className="truncate">{openingsLabel}</span>
              </span>
            )}
          </div>
        </div>

        {/* Bottom Divider + Right-Aligned View Details */}
        <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-end">
          <Link
            href={`/jobs/${opportunity.id}`}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-sans text-xs font-bold leading-4 text-[#1769D2] hover:text-[#1557B0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769D2]/30 rounded"
          >
            <span>View Details</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </article>
    </div>
  );
}
