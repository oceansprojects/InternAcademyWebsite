"use client";

import * as React from "react";
import { Briefcase, Code2, Users } from "lucide-react";
import type { EnquiryType, InterestDomain } from "@/constants/enquiry";
import { EnquiryForm } from "./EnquiryForm";
import { EnquiryCourseDiscovery } from "./EnquiryCourseDiscovery";

const VALUE_POINTS = [
  {
    icon: Code2,
    title: "Hands-on Cohorts",
    description: "Structured Python, Data, Web, and UI/UX tracks built around real projects.",
  },
  {
    icon: Briefcase,
    title: "Portfolio Internships",
    description: "Practical industry exposure and verified project work to launch your career.",
  },
  {
    icon: Users,
    title: "Local & Online Mentorship",
    description: "Guided counselling in Chhatrapati Sambhajinagar and online.",
  },
] as const;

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
      className="mx-auto w-full max-w-7xl overflow-x-clip px-4 pb-16 pt-[92px] sm:px-6 sm:pt-28 lg:px-8"
    >
      {/* Hero + Enquiry Form Two-Column Section */}
      <section
        aria-labelledby="enquiry-page-heading"
        className="grid min-w-0 grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12"
      >
        {/* Left Column: Minimal Value Proposition */}
        <div className="min-w-0 space-y-6 lg:col-span-5 lg:sticky lg:top-24">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-1 text-xs font-semibold tracking-wide text-[#004aad]">
              <span className="size-1.5 rounded-full bg-[#004aad]" aria-hidden="true" />
              Admissions & Career Guidance
            </span>
            <h1
              id="enquiry-page-heading"
              className="font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl leading-tight"
            >
              Find your right tech training or internship track.
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              Share your background and goals so our team can match you with the right cohort, syllabus, and internship pathway.
            </p>
          </div>

          <ul className="space-y-3.5 pt-1">
            {VALUE_POINTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3.5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#004aad]">
                    <Icon className="size-4.5" aria-hidden="true" />
                  </div>
                  <div className="space-y-0.5">
                    <h2 className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </h2>
                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Dev-only placeholder container */}
          {process.env.NODE_ENV !== "production" && (
            <div
              data-testid="hero-placeholder"
              className="sr-only"
              aria-hidden="true"
            />
          )}
        </div>

        {/* Right Column: Primary Enquiry Form */}
        <div className="min-w-0 lg:col-span-7">
          <EnquiryForm
            onEnquiryTypeChange={setSelectedEnquiryType}
            onInterestDomainChange={setSelectedInterestDomain}
          />
        </div>
      </section>

      {/* Dynamic Published Course Catalog & Live Preference Prioritization */}
      <EnquiryCourseDiscovery
        enquiryType={selectedEnquiryType}
        interestDomain={selectedInterestDomain}
      />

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
