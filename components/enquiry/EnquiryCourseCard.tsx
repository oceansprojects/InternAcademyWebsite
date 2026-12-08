"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Clock,
  Download,
  Sparkles,
} from "lucide-react";
import {
  getOptionLabel,
  INTEREST_DOMAIN_OPTIONS,
} from "@/constants/enquiry";
import type { PublicEnquiryCourse } from "@/services/enquiry.service";
import { cn } from "@/lib/utils";

interface EnquiryCourseCardProps {
  course: PublicEnquiryCourse;
  recommended: boolean;
}

const BATCH_MODE_LABELS: Record<PublicEnquiryCourse["batch_mode"], string> = {
  offline: "Offline Cohort",
  online: "Online Cohort",
  hybrid: "Hybrid Cohort",
};

export function EnquiryCourseCard({
  course,
  recommended,
}: EnquiryCourseCardProps) {
  const [imgFailed, setImgFailed] = React.useState(false);

  const domainBadges = React.useMemo(() => {
    if (Array.isArray(course.domain_keys) && course.domain_keys.length > 0) {
      return course.domain_keys.map((key) =>
        getOptionLabel(INTEREST_DOMAIN_OPTIONS, key)
      );
    }
    return course.category ? [course.category] : [];
  }, [course.domain_keys, course.category]);

  const techList = Array.isArray(course.technologies)
    ? course.technologies
        .map((t) => t.label?.trim())
        .filter((label): label is string => Boolean(label))
    : [];
  const visibleTech = techList.slice(0, 4);
  const extraTechCount = Math.max(0, techList.length - 4);

  const summary =
    course.description?.trim() ||
    course.subtitle?.trim() ||
    "Structured cohort training with hands-on projects and mentorship.";

  const hasImage = Boolean(course.card_image_url?.trim()) && !imgFailed;
  const syllabusDownloadUrl = course.syllabus?.downloadUrl ?? null;

  return (
    <article
      data-testid={`enquiry-course-card-${course.slug}`}
      data-recommended={recommended ? "true" : "false"}
      className={cn(
        "group flex h-full flex-col justify-between overflow-hidden rounded-xl bg-card transition-colors",
        recommended
          ? "border-2 border-[#004aad] ring-2 ring-[#004aad]/15"
          : "border border-border hover:border-[#004aad]/40"
      )}
    >
      <div>
        {/* Thumbnail */}
        <div className="relative h-44 w-full overflow-hidden bg-slate-100">
          {hasImage ? (
            <img
              src={course.card_image_url!}
              alt={course.title}
              onError={() => setImgFailed(true)}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] text-[#004aad]">
              <BookOpen className="size-10 opacity-70" aria-hidden="true" />
            </div>
          )}

          {/* Top Left Recommended Badge (Case 1 & Case 2 match only) */}
          {recommended && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#004aad] px-3 py-1 text-[11px] font-bold tracking-wide text-white">
              <Sparkles className="size-3" aria-hidden="true" />
              Recommended for You
            </span>
          )}

          {/* Top Right Duration Badge */}
          {course.duration_weeks > 0 && (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-800 border border-slate-200/80">
              <Clock className="size-3 text-[#004aad]" aria-hidden="true" />
              {course.duration_weeks} Weeks
            </span>
          )}
        </div>

        {/* Body */}
        <div className="p-5">
          {/* Domain / Category & Mode */}
          <div className="flex flex-wrap items-center gap-1.5">
            {domainBadges.map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#004aad]"
              >
                {label}
              </span>
            ))}
            <span className="text-[11px] font-medium text-muted-foreground">
              {BATCH_MODE_LABELS[course.batch_mode] ?? "Cohort"}
            </span>
          </div>

          <h3 className="mt-2.5 font-heading text-lg font-bold leading-snug text-foreground line-clamp-2 group-hover:text-[#004aad] transition-colors">
            {course.title}
          </h3>

          <p className="mt-2 text-sm leading-relaxed text-muted-foreground line-clamp-3">
            {summary}
          </p>

          {visibleTech.length > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {visibleTech.map((tech) => (
                <span
                  key={tech}
                  className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-foreground/85"
                >
                  {tech}
                </span>
              ))}
              {extraTechCount > 0 && (
                <span className="inline-flex items-center rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#004aad]">
                  +{extraTechCount} more
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="border-t border-border px-5 py-4 flex flex-wrap items-center gap-2.5">
        {syllabusDownloadUrl && (
          <a
            href={syllabusDownloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted/60 hover:border-foreground/30 transition-colors whitespace-nowrap"
          >
            <Download className="size-3.5 text-[#004aad]" aria-hidden="true" />
            <span>Download Syllabus</span>
          </a>
        )}

        <Link
          href={`/courses/${course.slug}`}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#004aad] px-3 py-2 text-xs font-semibold text-white hover:bg-[#00357f] transition-colors whitespace-nowrap"
        >
          <span>Explore Course</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
