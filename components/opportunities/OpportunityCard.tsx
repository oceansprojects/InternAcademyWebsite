"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Building2,
  MapPin,
  Clock,
  Users,
  ArrowRight,
} from "lucide-react";
import type { Opportunity } from "@/types/company";

interface OpportunityCardProps {
  opportunity: Opportunity;
}

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  internship: "Internship",
  full_time: "Full-Time",
  "full-time": "Full-Time",
  part_time: "Part-Time",
  "part-time": "Part-Time",
  contract: "Contract",
  freelance: "Freelance",
};

function formatEmploymentType(type?: string | null): string {
  const normalized = type?.trim().toLowerCase();
  if (!normalized) return "Opportunity";
  if (EMPLOYMENT_TYPE_LABELS[normalized]) {
    return EMPLOYMENT_TYPE_LABELS[normalized];
  }
  return normalized
    .split(/[_-\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const WORK_MODE_LABELS: Record<string, string> = {
  on_site: "On-Site",
  remote: "Remote",
  hybrid: "Hybrid",
};

export default function OpportunityCard({ opportunity }: OpportunityCardProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const typeLabel = formatEmploymentType(opportunity.type);
  const companyName = opportunity.company_name?.trim() || "Partner Company";
  const workModeLabel = WORK_MODE_LABELS[opportunity.work_mode] || "On-Site";
  const experienceLabel = opportunity.years_experience
    ? `${opportunity.years_experience} yrs exp`
    : null;
  const openingsLabel =
    typeof opportunity.openings === "number" && opportunity.openings > 0
      ? `${opportunity.openings} opening${opportunity.openings === 1 ? "" : "s"}`
      : null;

  const hasValidLogo =
    Boolean(opportunity.company_logo_url?.trim()) && !logoFailed;

  return (
    <div className="h-full pt-8">
      <article className="relative group flex h-full flex-col justify-between rounded-xl rounded-tl-none border border-[#CBD5E1]/90 bg-[#FFFFFF] p-5 transition-colors hover:border-[#1E40AF]/60">
        {/* Top-left layered folder tab with white surface merging into the card top border */}
        <div
          className="absolute bottom-full left-[-1px] z-10 inline-flex items-center rounded-t-[14px] border border-b-0 border-[#CBD5E1]/90 bg-[#FFFFFF] px-2.5 pt-[7px] pb-[5px] shadow-[0_-2px_8px_rgba(15,23,42,0.04)] transition-colors group-hover:border-[#1E40AF]/60 after:pointer-events-none after:content-[''] after:absolute after:inset-x-[1px] after:-bottom-[2px] after:h-[3px] after:bg-[#FFFFFF]"
        >
          <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#1E40AF] px-2.5 py-1 text-[11px] font-bold leading-none tracking-wide text-white transition-colors group-hover:bg-[#1E3A8A]">
            {typeLabel}
          </span>
        </div>

        <div>
          {/* Top Section: Ice-blue icon box + Single-line Company Name + 2-line Title */}
          <div className="flex items-start gap-3">
            <div className="size-10 shrink-0 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center overflow-hidden">
              {hasValidLogo ? (
                <img
                  src={opportunity.company_logo_url!}
                  alt={companyName}
                  onError={() => setLogoFailed(true)}
                  className="size-full object-cover"
                />
              ) : (
                <Building2
                  className="size-5 text-[#1E40AF]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                {companyName}
              </p>

              <h3 className="mt-1 min-h-[2.5rem] overflow-hidden text-ellipsis break-words font-montserrat text-[15.5px] font-bold leading-[1.28] text-[#0F172A] line-clamp-2 group-hover:text-[#1E40AF] transition-colors">
                {opportunity.title}
              </h3>
            </div>
          </div>

          {/* Middle Section: Compact 2-Line Clamped Description */}
          <div className="mt-2.5 min-h-[2.25rem]">
            {opportunity.description?.trim() ? (
              <p className="overflow-hidden text-ellipsis break-words text-xs leading-[1.5] text-[#475569] line-clamp-2">
                {opportunity.description}
              </p>
            ) : (
              <p className="overflow-hidden text-ellipsis break-words text-xs leading-[1.5] text-[#64748B] line-clamp-2">
                View opportunity details for responsibilities and requirements.
              </p>
            )}
          </div>
        </div>

        {/* Bottom Section: Single Horizontal Row (Metadata Left | View Details Right) */}
        <div className="mt-4 flex flex-nowrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
          <div className="flex min-w-0 flex-1 items-center gap-x-2.5 overflow-hidden text-[11.5px] text-[#475569]">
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

          <Link
            href={`/jobs/${opportunity.id}`}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#1E40AF] hover:text-[#1E3A8A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]/30 rounded"
          >
            <span>View Details</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </article>
    </div>
  );
}
