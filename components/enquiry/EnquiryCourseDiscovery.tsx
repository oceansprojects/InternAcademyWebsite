"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Briefcase, RefreshCw, Sparkles } from "lucide-react";
import type { EnquiryType, InterestDomain } from "@/constants/enquiry";
import type { PublicEnquiryCourse } from "@/services/enquiry.service";
import { prioritizeEnquiryCourses } from "@/lib/enquiry/course-prioritization";
import { EnquiryCourseCard } from "./EnquiryCourseCard";

interface EnquiryCourseDiscoveryProps {
  enquiryType: EnquiryType | "";
  interestDomain: InterestDomain | "";
}

export function EnquiryCourseDiscovery({
  enquiryType,
  interestDomain,
}: EnquiryCourseDiscoveryProps) {
  const [courses, setCourses] = React.useState<PublicEnquiryCourse[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadCourses = React.useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/enquiry/courses", {
        method: "GET",
        signal,
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !Array.isArray(json?.data)) {
        throw new Error(json?.message || "Failed to load courses.");
      }
      if (!signal?.aborted) {
        setCourses(json.data as PublicEnquiryCourse[]);
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      if (!signal?.aborted) {
        setError("Unable to load courses right now. Please try again.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void loadCourses(controller.signal);
    return () => controller.abort();
  }, [loadCourses]);

  const { orderedCourses, recommendedCount, mode, selectedDomainLabel } =
    React.useMemo(
      () => prioritizeEnquiryCourses(courses, enquiryType, interestDomain),
      [courses, enquiryType, interestDomain]
    );

  return (
    <section
      id="enquiry-course-discovery"
      aria-labelledby="enquiry-courses-heading"
      className="mt-14 border-t border-border pt-10"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#004aad]">
            Program Catalog
          </span>
          <h2
            id="enquiry-courses-heading"
            className="mt-1 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            {mode === "prioritized"
              ? `Recommended Tracks for ${selectedDomainLabel}`
              : "Explore Our Training Programs"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "prioritized"
              ? `Showing ${recommendedCount} matching program${recommendedCount === 1 ? "" : "s"} first based on your preferences — all other active courses follow below.`
              : "Browse our hands-on cohorts, inspect syllabi, or select your preferences above for tailored recommendations."}
          </p>
        </div>

        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#004aad] hover:underline shrink-0"
        >
          <span>View All Courses</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Contextual Status Notices */}
      {mode === "prioritized" && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1E3A8A]"
        >
          <Sparkles className="size-4 shrink-0 text-[#004aad]" aria-hidden="true" />
          <span>
            Prioritized {recommendedCount} course
            {recommendedCount === 1 ? "" : "s"} matching{" "}
            <strong>{selectedDomainLabel}</strong> at the top of the list.
          </span>
        </div>
      )}

      {mode === "no_exact_match" && courses.length > 0 && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
        >
          <span>
            No exact course match found for{" "}
            <strong className="text-foreground">{selectedDomainLabel}</strong>.
            Explore our other courses below.
          </span>
        </div>
      )}

      {mode === "internship_browse" && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-xs text-foreground"
        >
          <span className="inline-flex items-center gap-2 text-muted-foreground">
            <Briefcase className="size-4 shrink-0 text-[#004aad]" aria-hidden="true" />
            Looking directly for internship openings? Check our active career board alongside our cohort programs below.
          </span>
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1 font-semibold text-[#004aad] hover:underline shrink-0"
          >
            <span>Browse Internships</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Courses Grid States */}
      <div className="mt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 items-stretch">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-border bg-card animate-pulse flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 bg-muted" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 w-28 rounded-full bg-muted" />
                    <div className="h-5 w-3/4 rounded bg-muted" />
                    <div className="space-y-1.5">
                      <div className="h-3 w-full rounded bg-muted" />
                      <div className="h-3 w-5/6 rounded bg-muted" />
                    </div>
                  </div>
                </div>
                <div className="border-t border-border px-5 py-4 flex gap-2.5">
                  <div className="h-8 flex-1 rounded-lg bg-muted" />
                  <div className="h-8 flex-1 rounded-lg bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <AlertCircle className="mx-auto size-8 text-destructive" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-foreground">{error}</p>
            <button
              type="button"
              onClick={() => void loadCourses()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#004aad] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00357f] transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : orderedCourses.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No active courses are currently published. Submit your enquiry above and our team will guide you directly.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 items-stretch">
            {orderedCourses.map(({ course, recommended }) => (
              <EnquiryCourseCard
                key={course.id}
                course={course}
                recommended={recommended}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
