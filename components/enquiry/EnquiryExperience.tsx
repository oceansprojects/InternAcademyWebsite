"use client";

import * as React from "react";
import type { EnquiryType, InterestDomain } from "@/constants/enquiry";
import { EnquiryForm } from "./EnquiryForm";

export function EnquiryExperience() {
  const [selectedEnquiryType, setSelectedEnquiryType] = React.useState<
    EnquiryType | ""
  >("");
  const [selectedInterestDomain, setSelectedInterestDomain] = React.useState<
    InterestDomain | ""
  >("");

  return (
    <div
      data-enquiry-type={selectedEnquiryType || "none"}
      data-interest-domain={selectedInterestDomain || "none"}
      className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 sm:pt-28 lg:px-8"
    >
      {/* Hero + Enquiry Form Two-Column Section */}
      <section
        aria-labelledby="enquiry-page-heading"
        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12"
      >
        {/* Left Column: Intro Copy & Dev-Only Hero Visual Placeholder (Phase 6 will finalize photography) */}
        <div className="space-y-6 lg:col-span-5 lg:sticky lg:top-24">
          <div className="space-y-3">
            <span className="inline-block rounded-md border border-border bg-secondary px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-secondary-foreground">
              Admissions & Career Guidance
            </span>
            <h1
              id="enquiry-page-heading"
              className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Start your tech training or internship journey.
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              Tell us what you are looking for — structured offline cohorts, practical internships, or guidance choosing the right track.
            </p>
          </div>

          <ul className="space-y-2.5 border-y border-border py-4 text-sm text-foreground/90">
            <li className="flex items-center justify-between gap-2">
              <span className="font-medium">Training Tracks</span>
              <span className="text-muted-foreground">Python, Data, Web & Design</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="font-medium">Internship Guidance</span>
              <span className="text-muted-foreground">Project-backed portfolios</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="font-medium">Counselling Location</span>
              <span className="text-muted-foreground">Chhatrapati Sambhajinagar & online</span>
            </li>
          </ul>

          {/* Dev-only placeholder container reserved for Phase 6 visual assets */}
          {process.env.NODE_ENV !== "production" && (
            <div
              data-testid="hero-placeholder"
              className="hidden rounded-lg border border-dashed border-border bg-muted/40 p-6 text-center lg:block"
            >
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Dev placeholder — visual asset scheduled in Phase 6
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Primary Enquiry Form */}
        <div className="lg:col-span-7">
          <EnquiryForm
            onEnquiryTypeChange={setSelectedEnquiryType}
            onInterestDomainChange={setSelectedInterestDomain}
          />
        </div>
      </section>

      {/* Course discovery slot prepared for Phase 7 */}
      <section
        id="enquiry-course-discovery"
        aria-label="Course Recommendations"
        className="mt-14 border-t border-border pt-10"
      >
        <p className="text-xs text-muted-foreground">
          Program recommendations update dynamically here once Phase 7 course discovery is connected.
        </p>
      </section>

      {/* Small footer attribution per spec (not under city combobox) */}
      <div className="mt-8 border-t border-border pt-4 text-xs text-muted-foreground">
        <span>Data sources: City and town gazetteer data includes </span>
        <a
          href="https://www.geonames.org/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-foreground"
        >
          GeoNames
        </a>
        <span> (CC BY 4.0).</span>
      </div>
    </div>
  );
}
