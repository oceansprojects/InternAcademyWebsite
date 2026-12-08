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
  const skills = Array.isArray(opportunity.tech_stack)
    ? Array.from(
        new Set(opportunity.tech_stack.map((s) => s.trim()).filter(Boolean))
      ).slice(0, 4)
    : [];

  const workModeLabel = WORK_MODE_LABELS[opportunity.work_mode] || "On-Site";
  const experienceLabel = opportunity.years_experience
    ? `${opportunity.years_experience} yrs exp`
    : null;
  const openingsLabel =
    typeof opportunity.openings === "number" && opportunity.openings > 0
      ? `${opportunity.openings} opening${opportunity.openings === 1 ? "" : "s"}`
      : null;

  return (
    <div className="h-full pt-8">
      <article className="relative group flex h-full flex-col justify-between rounded-xl rounded-tl-none border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors hover:border-[#CBD5E1]">
        {/* Top-left layered folder tab with white surface merging seamlessly into card top border */}
        <div
          className="absolute bottom-full left-[-1px] z-10 inline-flex items-center rounded-t-[14px] border border-b-0 border-[#E2E8F0] bg-[#FFFFFF] px-2.5 pt-[7px] pb-[5px] transition-colors group-hover:border-[#CBD5E1] after:pointer-events-none after:content-[''] after:absolute after:inset-x-[1px] after:-bottom-[2px] after:h-[3px] after:bg-[#FFFFFF]"
        >
          <span
            className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 font-sans text-[11px] font-bold uppercase tracking-wider leading-none ${badge.bg} ${badge.text}`}
          >
            {badge.label}
          </span>
        </div>

        <div>
          {/* Company Name + Job Title */}
          <div>
            <p className="font-inter text-xs font-semibold uppercase tracking-wider text-[#64748B] truncate">
              {companyName}
            </p>

            <h3 className="mt-1.5 font-sans text-[21px] sm:text-[22px] font-extrabold leading-[1.22] tracking-[-0.02em] text-[#004aad] line-clamp-2 group-hover:text-[#1769D2] transition-colors">
              {opportunity.title}
            </h3>
          </div>

          {/* Role Overview */}
          {/* <div className="mt-4">
            <p className="font-sans text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              ROLE OVERVIEW
            </p>
            <p
              className={`mt-1.5 font-inter text-[13.5px] leading-relaxed line-clamp-3 ${
                summary.isFallback ? "text-[#64748B]" : "text-[#334155]"
              }`}
            >
              {summary.text}
            </p>
          </div> */}

          {/* Key Skills (rendered only when employer specified tech_stack) */}
          {skills.length > 0 && (
            <div className="mt-4">
              <p className="font-sans text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                KEY SKILLS
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8F8F4] px-2.5 py-1 font-inter text-xs font-medium text-[#172554]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Work Mode, Experience & Openings */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-inter text-xs text-[#475569]">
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
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-sans text-xs font-bold text-[#1769D2] hover:text-[#1557B0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769D2]/30 rounded"
          >
            <span>View Details</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </article>
    </div>
  );
}
