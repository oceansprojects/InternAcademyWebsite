"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { InternBotWidget } from "@/components/internbot-widget";
import OpportunityCard from "@/components/opportunities/OpportunityCard";
import { JobsHeroIllustration } from "@/components/opportunities/JobsHeroIllustration";
import { Search, Briefcase } from "lucide-react";
import type { Opportunity } from "@/types/company";

export default function JobsListingPage() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedWorkMode, setSelectedWorkMode] = useState<string>("all");

  useEffect(() => {
    const controller = new AbortController();

    async function loadOpportunities() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedType !== "all") params.set("type", selectedType);
        if (selectedWorkMode !== "all") params.set("work_mode", selectedWorkMode);
        if (searchQuery.trim()) params.set("search", searchQuery.trim());

        const res = await fetch(`/api/opportunities?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok && !controller.signal.aborted) {
          const data = await res.json();
          const now = Date.now();
          const openOnly = (Array.isArray(data) ? data : []).filter((opp) => {
            if (!opp || opp.status !== "active" || opp.is_active === false) {
              return false;
            }
            if (opp.application_deadline) {
              const deadlineMs = new Date(opp.application_deadline).getTime();
              if (!Number.isNaN(deadlineMs) && deadlineMs <= now) {
                return false;
              }
            }
            return true;
          });
          setOpportunities(openOnly);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          console.error("Failed to load opportunities:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    const timer = setTimeout(() => {
      void loadOpportunities();
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedType, selectedWorkMode, searchQuery]);

  return (
    <div className="min-h-screen bg-white text-[#172554] font-inter flex flex-col">
      <SiteHeader />

      <main className="flex-1 pt-[64px] sm:pt-[74px]">
        {/* Hero Section: Pale-Blue Surface pairing Deep Navy (#172554) & Primary Blue (#1769D2) */}
        <section className="relative overflow-hidden bg-[#EFF4FF] border-b border-[#E2E8F0] py-[16px]">
          {/* Subtle decorative pale-blue curved backdrop shape on right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-10 h-40 w-44 sm:-right-20 sm:h-48 sm:w-64 md:-right-24 md:-top-12 md:h-56 md:w-80 rounded-full bg-[#DBEAFE]/75"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="flex items-center justify-between gap-3 sm:gap-5 md:grid md:grid-cols-12 md:items-center md:gap-4">
              <div className="flex-1 min-w-0 md:col-span-8 text-left">
                <h1 className="font-sans text-[1.375rem] leading-[1.2] sm:text-3xl lg:text-[2.25rem] font-extrabold text-[#172554] tracking-tight">
                  Explore{" "}
                  <span className="text-[#1769D2]">Opportunities</span>
                </h1>

                <p className="mt-1 sm:mt-1.5 max-w-2xl font-inter text-xs sm:text-sm text-[#475569] leading-relaxed">
                  Kickstart your career with the right opportunities
                </p>
              </div>

              <div className="shrink-0 flex md:col-span-4 justify-end items-center">
                <JobsHeroIllustration className="w-24 sm:w-32 md:w-36 lg:w-44 h-auto shrink-0" />
              </div>
            </div>
          </div>
        </section>

        {/* Single-line Responsive Filter Tabs + Search + Work Mode Bar */}
        <section className="bg-white pt-6 sm:pt-7">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              {/* Left: Segmented Type Tabs */}
              <div
                role="tablist"
                aria-label="Quick opportunity type filter"
                className="inline-flex w-full sm:w-auto items-center rounded-full border border-[#E2E8F0] bg-[#FFFFFF] p-1 shrink-0"
              >
                {(
                  [
                    { value: "all", label: "All" },
                    { value: "internship", label: "Internships" },
                    { value: "full_time", label: "Full-Time" },
                  ] as const
                ).map((tab) => {
                  const isActive = selectedType === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedType(tab.value)}
                      className={`flex-1 sm:flex-initial rounded-full px-4 py-1.5 font-sans text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[#1769D2] text-white"
                          : "text-[#475569] hover:text-[#172554] hover:bg-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Right: Search Input + Work Mode Dropdown */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto lg:min-w-[440px] xl:min-w-[520px]">
                <div className="relative flex-1 flex items-center min-w-0">
                  <Search
                    className="absolute left-3.5 size-4 text-[#64748B] pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    aria-label="Search opportunities"
                    placeholder="Search jobs, companies, roles..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 font-inter text-sm rounded-full bg-[#FFFFFF] border border-[#E2E8F0] text-[#172554] placeholder:text-[#64748B] hover:border-[#CBD5E1] focus:border-[#1769D2] focus:ring-2 focus:ring-[#1769D2]/15 outline-none transition-colors"
                  />
                </div>

                <select
                  aria-label="Filter by work mode"
                  value={selectedWorkMode}
                  onChange={(e) => setSelectedWorkMode(e.target.value)}
                  className="px-4 py-2 font-inter text-xs font-semibold rounded-full bg-[#FFFFFF] border border-[#E2E8F0] text-[#172554] hover:border-[#CBD5E1] outline-none focus:border-[#1769D2] focus:ring-2 focus:ring-[#1769D2]/15 cursor-pointer shrink-0 transition-colors"
                >
                  <option value="all">All Work Modes</option>
                  <option value="on_site">On-Site</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            <hr className="mt-5 sm:mt-6 border-0 border-t border-[#E2E8F0]" />
          </div>
        </section>

        {/* Job Listing Section: Warm Off-White (#F8F8F4) Canvas containing Flat White (#FFFFFF) Cards */}
        <section className="bg-white pt-6 sm:pt-7 pb-10 sm:pb-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Cards Grid */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div key={idx} className="relative h-full pt-8">
                    <div className="absolute top-0 left-0 z-20 inline-flex items-center rounded-t-[14px] border border-b-0 border-[#E2E8F0] bg-[#FFFFFF] px-2.5 pt-[7px] pb-[7px]">
                      <div className="h-[19px] bg-[#D1FAE5]/70 rounded-full w-20" />
                    </div>
                    <div className="relative z-10 h-full rounded-xl rounded-tl-none bg-[#FFFFFF] border border-[#E2E8F0] p-6 animate-pulse flex flex-col justify-between">
                      <div>
                        <div className="h-4 flex items-center">
                          <div className="h-3 bg-[#E2E8F0] rounded w-1/3" />
                        </div>
                        <div className="mt-1.5 h-[26px] flex items-center">
                          <div className="h-5 bg-[#CBD5E1]/70 rounded w-3/4" />
                        </div>
                        <div className="mt-4">
                          <div className="h-4 flex items-center">
                            <div className="h-2.5 bg-[#E2E8F0] rounded w-24" />
                          </div>
                          <div className="mt-1.5 h-[63px] space-y-2 py-0.5">
                            <div className="h-3 bg-[#F1F5F9] rounded w-full" />
                            <div className="h-3 bg-[#F1F5F9] rounded w-11/12" />
                            <div className="h-3 bg-[#F1F5F9] rounded w-3/4" />
                          </div>
                        </div>
                        <div className="mt-4">
                          <div className="h-4 flex items-center">
                            <div className="h-2.5 bg-[#E2E8F0] rounded w-20" />
                          </div>
                          <div className="mt-2 h-[60px] flex flex-wrap content-start gap-1.5">
                            <div className="h-[26px] bg-white border border-[#E2E8F0] rounded-md w-14" />
                            <div className="h-[26px] bg-white border border-[#E2E8F0] rounded-md w-16" />
                            <div className="h-[26px] bg-white border border-[#E2E8F0] rounded-md w-14" />
                          </div>
                        </div>
                        <div className="mt-4 h-5 flex items-center gap-3">
                          <div className="h-3 bg-[#F1F5F9] rounded w-16" />
                          <div className="h-3 bg-[#F1F5F9] rounded w-16" />
                          <div className="h-3 bg-[#F1F5F9] rounded w-20" />
                        </div>
                      </div>
                      <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex justify-end">
                        <div className="h-4 bg-[#DBEAFE] rounded w-20" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : opportunities.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-12 text-center max-w-lg mx-auto">
                <div className="size-14 rounded-xl bg-[#EFF4FF] border border-[#DBEAFE] text-[#1769D2] flex items-center justify-center mx-auto mb-4">
                  <Briefcase className="size-7" />
                </div>
                <h2 className="font-sans text-lg font-bold text-[#172554] mb-2">
                  No Open Opportunities Found
                </h2>
                <p className="font-inter text-xs text-[#475569] mb-6 leading-relaxed">
                  {searchQuery.trim() || selectedType !== "all" || selectedWorkMode !== "all"
                    ? "We couldn't find any active opportunities matching your current search or filter criteria. Try adjusting your keywords or filters."
                    : "There are currently no active openings accepting applications. Please check back soon or explore our training programs!"}
                </p>
                {(searchQuery.trim() || selectedType !== "all" || selectedWorkMode !== "all") ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedType("all");
                      setSelectedWorkMode("all");
                    }}
                    className="font-sans text-xs font-bold px-4 py-2 rounded-lg bg-[#1769D2] text-white hover:bg-[#1557B0] transition-colors cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                ) : (
                  <Link
                    href="/courses"
                    className="inline-block font-sans text-xs font-bold px-4 py-2 rounded-lg bg-[#1769D2] text-white hover:bg-[#1557B0] transition-colors"
                  >
                    Explore Programs
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                {opportunities.map((opp) => (
                  <OpportunityCard key={opp.id} opportunity={opp} />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <SiteFooter />
      <InternBotWidget />
    </div>
  );
}
