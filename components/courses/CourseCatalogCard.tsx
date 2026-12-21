"use client";

import * as React from "react";
import Link from "next/link";
import {
  Star,
  Laptop,
  Brain,
  Palette,
  Cloud,
  Sparkles,
  Megaphone,
  ChevronRight,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const COURSE_CATEGORY_VISUALS: Record<
  string,
  {
    gradient: string;
    icon: React.ComponentType<{ className?: string }>;
    level: "Beginner" | "Intermediate" | "Advanced";
  }
> = {
  Engineering: {
    gradient: "from-[#004aad] to-[#00b4d8]",
    icon: Laptop,
    level: "Intermediate",
  },
  Data: {
    gradient: "from-[#0f172a] to-[#004aad]",
    icon: Brain,
    level: "Intermediate",
  },
  Design: {
    gradient: "from-[#00b4d8] to-[#f5c518]",
    icon: Palette,
    level: "Beginner",
  },
  Marketing: {
    gradient: "from-[#f5c518] to-[#dc2626]",
    icon: Megaphone,
    level: "Beginner",
  },
  Cloud: {
    gradient: "from-[#4f8ef7] to-[#7c5cfc]",
    icon: Cloud,
    level: "Advanced",
  },
  AI: {
    gradient: "from-[#5856d6] to-[#34c759]",
    icon: Sparkles,
    level: "Advanced",
  },
  default: {
    gradient: "from-[#374151] to-[#6b7280]",
    icon: Laptop,
    level: "Beginner",
  },
};

export function getCourseCategoryVisuals(category: string | null) {
  if (!category) return COURSE_CATEGORY_VISUALS.default;
  return COURSE_CATEGORY_VISUALS[category] ?? COURSE_CATEGORY_VISUALS.default;
}

export function formatCourseInr(n: number): string {
  return "₹" + n.toLocaleString("en-IN");
}

export function formatCourseDuration(weeks?: number | null): string | null {
  if (!weeks || weeks <= 0) return null;
  if (weeks % 4 === 0) {
    const months = weeks / 4;
    return `${months} ${months === 1 ? "month" : "months"}`;
  }
  return `${weeks} weeks`;
}

export function extractCourseLevel(
  subtitle: string | null | undefined,
  fallback: string
): string {
  const s = (subtitle ?? "").trim();
  const m = s.match(
    /^(Beginner to Intermediate|Beginner|Intermediate|Advanced)\b/i
  );
  return m ? m[1] : fallback;
}

export interface CourseCatalogCardProgram {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string | null;
  card_image_url?: string | null;
  duration_weeks?: number;
  batch_mode?: string | null;
  is_popular?: boolean;
  technologies?: Array<{ label: string }>;
  price_visible?: boolean;
  can_enroll?: boolean;
  base_price?: number;
  discounted_price?: number;
  syllabus?: {
    viewUrl: string;
    downloadUrl: string;
  } | null;
}

interface CourseCatalogCardProps {
  program: CourseCatalogCardProgram;
  recommended?: boolean;
  syllabusDownloadUrl?: string | null;
  testId?: string;
}

export function CourseCatalogCard({
  program,
  recommended = false,
  syllabusDownloadUrl = null,
  testId,
}: CourseCatalogCardProps) {
  const [imageFailed, setImageFailed] = React.useState(false);

  React.useEffect(() => {
    setImageFailed(false);
  }, [program.card_image_url]);

  const { gradient, icon: IconComponent, level } = getCourseCategoryVisuals(
    program.category
  );
  const cardImageUrl = program.card_image_url?.trim() || null;
  const hasCardImage = Boolean(cardImageUrl) && !imageFailed;
  const overlayHeader = program.title.toUpperCase();
  const resolvedSyllabusDownloadUrl =
    syllabusDownloadUrl ?? program.syllabus?.downloadUrl ?? null;
  const isLocalSyllabusDownload = Boolean(
    resolvedSyllabusDownloadUrl &&
      resolvedSyllabusDownloadUrl.startsWith("/api/syllabus/")
  );
  const showPrice =
    program.price_visible === true &&
    typeof program.discounted_price === "number" &&
    program.discounted_price > 0;
  const hasBasePrice =
    showPrice &&
    typeof program.base_price === "number" &&
    program.base_price > program.discounted_price!;
  const discountPercent = hasBasePrice
    ? Math.round(
        ((program.base_price! - program.discounted_price!) /
          program.base_price!) *
          100
      )
    : 0;
  const durationLabel = formatCourseDuration(program.duration_weeks);
  const levelLabel = extractCourseLevel(program.subtitle, level);
  const modeLabel = program.batch_mode
    ? program.batch_mode.charAt(0).toUpperCase() +
      program.batch_mode.slice(1).toLowerCase()
    : null;
  const techChips = Array.isArray(program.technologies)
    ? program.technologies.slice(0, 4)
    : [];

  return (
    <div
      data-testid={testId}
      data-recommended={recommended ? "true" : "false"}
      className={cn(
        "bg-white rounded-[24px] p-3.5 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between h-full",
        recommended
          ? "border-2 border-[#004aad] ring-2 ring-[#004aad]/15"
          : "border border-slate-200/60"
      )}
    >
      {/* Thumbnail Wrapper */}
      <div className="relative overflow-visible">
        <div
          className={`h-40 rounded-[18px] bg-gradient-to-br ${gradient} p-4.5 relative overflow-hidden flex flex-col justify-between text-white group`}
        >
          {hasCardImage && cardImageUrl ? (
            <img
              src={cardImageUrl}
              alt={program.title}
              onError={() => setImageFailed(true)}
              className="absolute inset-0 h-full w-full object-fit transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            /* Background subtle light radial overlay */
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.12),transparent_50%)]" />
          )}

          {program.is_popular && (
            <div className="pointer-events-none absolute right-[-32px] top-4 z-30 rotate-[35deg] bg-[#f5c518] px-10 py-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-[#004aad] shadow-sm">
              Popular
            </div>
          )}

          {/* Top capsule badges and Mini Logo */}
          <div className="flex justify-between items-start gap-2 z-10 w-full">
            <div className="flex flex-wrap items-center gap-1.5">
              {recommended && (
                <span className="inline-flex items-center gap-1 bg-white text-[#004aad] text-[9px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-sm">
                  <Sparkles className="size-2.5" aria-hidden="true" />
                  Recommended for You
                </span>
              )}
            </div>

            {!hasCardImage && (
              /* Small Logo Badge */
              <div className="bg-white/15 backdrop-blur-md border border-white/20 p-1 rounded-lg text-white select-none shrink-0">
                <IconComponent className="size-3.5" />
              </div>
            )}
          </div>

          {!hasCardImage && (
            /* Overlay Course Title */
            <div className="flex justify-between items-end mt-auto z-10 w-full pr-16">
              <h4 className="font-montserrat text-sm sm:text-base font-extrabold uppercase tracking-tight leading-none text-left line-clamp-2">
                {overlayHeader}
              </h4>
            </div>
          )}
        </div>
      </div>

      {/* Card Content Area */}
      <div className="pt-4 px-1 flex-grow flex flex-col justify-between space-y-3">
        <div className="space-y-1">
          {/* Course Title */}
          <h3 className="font-sans text-sm sm:text-base font-medium text-slate-800 leading-snug tracking-tight text-left">
            {program.title}
          </h3>

          {/* Category line */}
          <p className="text-[11px] font-normal text-slate-400 text-left">
            {program.subtitle ? (
              <>
                {program.subtitle} in{" "}
                <span className="text-slate-500 font-medium">
                  {program.category ?? "General"}
                </span>
              </>
            ) : (
              <span className="text-slate-500 font-medium">
                {program.category ?? "General"}
              </span>
            )}
          </p>

          {(durationLabel || modeLabel) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {durationLabel && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 capitalize">
                  {durationLabel}
                </span>
              )}
              {modeLabel && (
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#004aad]">
                  {modeLabel}
                </span>
              )}
            </div>
          )}

          {techChips.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {techChips.map((tech) => (
                <span
                  key={tech.label}
                  className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                >
                  {tech.label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Row containing ratings and pricing */}
        <div className="space-y-3.5 pt-3.5 border-t border-slate-100">
          <div className="flex justify-between items-center">
            {/* Static rating display (matches /courses card) */}
            <div className="flex items-center gap-1">
              <div className="flex gap-0.5 text-amber-400">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`size-3 ${
                      i < 4
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-200"
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold text-slate-600 ml-1">
                4.5
              </span>
            </div>

            {/* Price Display or neutral Enquire CTA when hidden */}
            {showPrice ? (
              <div className="flex flex-col items-end">
                <div className="flex items-baseline gap-1">
                  <span className="font-sans text-sm font-semibold text-slate-800 leading-none">
                    {formatCourseInr(program.discounted_price!)}
                  </span>
                  {hasBasePrice && (
                    <span className="text-[10px] font-normal text-slate-400 line-through">
                      {formatCourseInr(program.base_price!)}
                    </span>
                  )}
                </div>
                {discountPercent > 0 && (
                  <span className="text-[9px] font-bold text-emerald-600">
                    {discountPercent}% OFF
                  </span>
                )}
              </div>
            ) : (
              <Link
                href="/enquiry"
                className="text-xs font-semibold text-[#004aad] hover:underline whitespace-nowrap"
              >
                Enquire for fees
              </Link>
            )}
          </div>

          {/* CTA Action(s) */}
          <div className="flex flex-wrap items-center gap-2">
            {resolvedSyllabusDownloadUrl && (
              <a
                href={resolvedSyllabusDownloadUrl}
                download={isLocalSyllabusDownload ? "" : undefined}
                target={isLocalSyllabusDownload ? undefined : "_blank"}
                rel={isLocalSyllabusDownload ? undefined : "noopener noreferrer"}
                className="flex-1 bg-white hover:bg-slate-50/50 border border-slate-200/80 text-slate-700 py-2 px-3 rounded-full text-xs font-semibold transition-all duration-150 text-center flex items-center justify-center gap-1 hover:border-slate-400 whitespace-nowrap"
              >
                <Download className="size-3.5 text-[#004aad]" aria-hidden="true" />
                <span>Syllabus</span>
              </a>
            )}

            <Link
              href={`/courses/${program.slug}`}
              className="flex-1 bg-white hover:bg-slate-50/50 border border-slate-200/80 text-slate-700 py-2 px-3 rounded-full text-xs font-semibold transition-all duration-150 text-center flex items-center justify-center gap-1 hover:border-slate-400 whitespace-nowrap"
            >
              Explore Course
              <ChevronRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
