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
    bg: "bg-[#eff6ff]",
    text: "text-[#004aad]",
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
    <article className="group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 transition-colors hover:border-[#004aad]/40">
      <div>
        {/* Top Row: Company Icon + Single-Line Name + Badge + 2-Line Clamped Title */}
        <div className="flex items-start gap-3.5">
          <div className="size-11 shrink-0 rounded-lg bg-[#eff6ff] border border-blue-100/80 flex items-center justify-center overflow-hidden">
            {hasValidLogo ? (
              <img
                src={opportunity.company_logo_url!}
                alt={companyName}
                onError={() => setLogoFailed(true)}
                className="size-full object-cover"
              />
            ) : (
              <Building2
                className="size-5 text-[#004aad]"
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

            <h3 className="mt-1 min-h-[2.75rem] overflow-hidden text-ellipsis break-words font-montserrat text-[16px] font-bold leading-snug text-slate-900 line-clamp-2 group-hover:text-[#004aad] transition-colors">
              {opportunity.title}
            </h3>
          </div>
        </div>

        {/* Middle: Consistent 2-Line Description Area */}
        <div className="mt-3.5 min-h-[2.75rem]">
          {opportunity.description?.trim() ? (
            <p className="overflow-hidden text-ellipsis break-words text-[13px] leading-relaxed text-slate-600 line-clamp-2">
              {opportunity.description}
            </p>
          ) : (
            <p className="overflow-hidden text-ellipsis break-words text-[13px] leading-relaxed text-slate-400 line-clamp-2">
              View opportunity details for responsibilities and requirements.
            </p>
          )}
        </div>
      </div>

      {/* Bottom Metadata & Action Row */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-slate-100 pt-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <MapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{workModeLabel}</span>
          </span>

          {experienceLabel && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Clock className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{experienceLabel}</span>
            </span>
          )}

          {openingsLabel && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Users className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{openingsLabel}</span>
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
