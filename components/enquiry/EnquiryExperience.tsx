"use client";

import * as React from "react";
import type { EnquiryType, InterestDomain } from "@/constants/enquiry";
import { EnquiryForm } from "./EnquiryForm";
import { EnquiryCourseDiscovery } from "./EnquiryCourseDiscovery";

export function EnquiryExperience() {
  const [selectedEnquiryType, setSelectedEnquiryType] = React.useState<
    EnquiryType | ""
  >("");
  const [selectedInterestDomain, setSelectedInterestDomain] = React.useState<
    InterestDomain | ""
  >("");

  const sectionRef = React.useRef<HTMLElement | null>(null);
  const leftPanelRef = React.useRef<HTMLDivElement | null>(null);

  // Forward wheel scroll from the sticky left visual into the right form while
  // the split section is in view and the form has remaining scroll room; once
  // the form reaches its top/bottom edge, let native document scroll take over.
  React.useEffect(() => {
    const leftEl = leftPanelRef.current;
    const sectionEl = sectionRef.current;
    if (!leftEl || !sectionEl) return;

    const handleLeftWheel = (event: WheelEvent) => {
      if (window.innerWidth < 768) return;
      if (Math.abs(event.deltaY) < 0.5) return;

      const formEl = sectionEl.querySelector<HTMLElement>(
        'form[data-enquiry-form="true"]'
      );
      if (!formEl) return;

      const style = window.getComputedStyle(formEl);
      const isScrollable =
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        formEl.scrollHeight > formEl.clientHeight + 2;
      if (!isScrollable) return;

      const sectionRect = sectionEl.getBoundingClientRect();
      const inSplitViewport =
        sectionRect.top <= 136 && sectionRect.bottom >= window.innerHeight - 100;
      if (!inSplitViewport) return;

      const delta = event.deltaY;
      const atTop = formEl.scrollTop <= 1;
      const atBottom =
        formEl.scrollTop + formEl.clientHeight >= formEl.scrollHeight - 1;

      if (delta > 0 && !atBottom) {
        event.preventDefault();
        formEl.scrollTop = Math.min(
          formEl.scrollHeight - formEl.clientHeight,
          formEl.scrollTop + delta
        );
      } else if (delta < 0 && !atTop && sectionRect.top >= 84) {
        event.preventDefault();
        formEl.scrollTop = Math.max(0, formEl.scrollTop + delta);
      }
    };

    leftEl.addEventListener("wheel", handleLeftWheel, { passive: false });
    return () => {
      leftEl.removeEventListener("wheel", handleLeftWheel);
    };
  }, []);

  return (
    <div
      data-enquiry-type={selectedEnquiryType || "none"}
      data-interest-domain={selectedInterestDomain || "none"}
      className="mx-auto w-full max-w-[1360px] overflow-x-clip px-4 pb-16 pt-[92px] sm:px-6 sm:pt-28 lg:px-8"
    >
      {/* Clean Two-Column Hero Visual (~42%) + Enquiry Form (~58%) */}
      <section
        ref={sectionRef}
        aria-labelledby="enquiry-page-heading"
        className="grid min-w-0 grid-cols-1 items-center gap-6 sm:gap-8 md:grid-cols-12 md:items-start md:gap-5 lg:gap-8 xl:gap-10"
      >
        <h1 id="enquiry-page-heading" className="sr-only">
          Intern Academy Enquiry &amp; Career Guidance
        </h1>

        {/* Left Column (~42%): Sticky on tablet/desktop while form scrolls, then moves with section */}
        <div
          ref={leftPanelRef}
          className="min-w-0 flex items-center justify-center md:col-span-5 md:sticky md:top-24 md:min-h-[calc(100vh-8.5rem)]"
        >
          <img
            src="/images/enquiry/enquiry_hs.png"
            alt="Student thinking about Jobs, Courses, Career Growth, and Internship opportunities at Intern Academy"
            width={1536}
            height={1024}
            loading="eager"
            decoding="async"
            className="pointer-events-none mx-auto block h-auto w-full max-w-[380px] sm:max-w-[480px] md:w-[108%] md:max-w-none lg:w-[122%] object-contain select-none"
          />

          {process.env.NODE_ENV !== "production" && (
            <div
              data-testid="hero-placeholder"
              className="sr-only"
              aria-hidden="true"
            />
          )}
        </div>

        {/* Right Column (~58%): Primary Enquiry Form */}
        <div className="min-w-0 md:col-span-7">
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
    </div>
  );
}
