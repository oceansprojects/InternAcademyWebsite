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

const TYPE_STYLES: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  internship: {
    label: "INTERNSHIP",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
  },
  full_time: {
    label: "FULL TIME",
    bg: "bg-[#EFF6FF]",
    text: "text-[#004AAD]",
  },
  part_time: {
    label: "PART TIME",
    bg: "bg-slate-100",
    text: "text-slate-700",
  },
  contract: {
    label: "CONTRACT",
    bg: "bg-amber-50",
    text: "text-amber-700",
  },
};

const WORK_MODE_LABELS: Record<string, string> = {
  on_site: "On-Site",
  remote: "Remote",
  hybrid: "Hybrid",
};

export default function OpportunityCard({ opportunity }: OpportunityCardProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const badge = TYPE_STYLES[opportunity.type] ?? TYPE_STYLES.internship;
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
    <article className="group flex h-full flex-col justify-between rounded-xl border border-[#E7EBF0] bg-white p-5 transition-colors hover:border-[#004aad]/40">
      <div>
        {/* Top Section: Light-blue icon box + Single-line Company Name + Badge + 2-line Title */}
        <div className="flex items-start gap-3">
          <div className="size-10 shrink-0 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center overflow-hidden">
            {hasValidLogo ? (
              <img
                src={opportunity.company_logo_url!}
                alt={companyName}
                onError={() => setLogoFailed(true)}
                className="size-full object-cover"
              />
            ) : (
              <Building2
                className="size-5 text-[#004AAD]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {companyName}
              </p>

              <span
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badge.bg} ${badge.text}`}
              >
                {badge.label}
              </span>
            </div>

            <h3 className="mt-1 min-h-[2.5rem] overflow-hidden text-ellipsis break-words font-montserrat text-[15.5px] font-bold leading-[1.28] text-slate-900 line-clamp-2 group-hover:text-[#004aad] transition-colors">
              {opportunity.title}
            </h3>
          </div>
        </div>

        {/* Middle Section: Compact 2-Line Clamped Description */}
        <div className="mt-2.5 min-h-[2.25rem]">
          {opportunity.description?.trim() ? (
            <p className="overflow-hidden text-ellipsis break-words text-xs leading-[1.5] text-slate-600 line-clamp-2">
              {opportunity.description}
            </p>
          ) : (
            <p className="overflow-hidden text-ellipsis break-words text-xs leading-[1.5] text-slate-400 line-clamp-2">
              View opportunity details for responsibilities and requirements.
            </p>
          )}
        </div>
      </div>

      {/* Bottom Section: Single Horizontal Row (Metadata Left | View Details Right) */}
      <div className="mt-4 flex flex-nowrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex min-w-0 flex-1 items-center gap-x-2.5 overflow-hidden text-[11.5px] text-slate-500">
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
            <MapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{workModeLabel}</span>
          </span>

          {experienceLabel && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
              <Clock className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{experienceLabel}</span>
            </span>
          )}

          {openingsLabel && (
            <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap">
              <Users className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{openingsLabel}</span>
            </span>
          )}
        </div>

        <Link
          href={`/jobs/${opportunity.id}`}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#004aad] hover:text-[#003087] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004aad]/40 rounded"
        >
          <span>View Details</span>
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
