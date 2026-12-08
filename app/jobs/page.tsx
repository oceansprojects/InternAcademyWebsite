"use client";

import { useState, useEffect } from "react";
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
          setOpportunities(Array.isArray(data) ? data : []);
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
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A] flex flex-col">
      <SiteHeader />

      <main className="flex-1 pt-[68px] sm:pt-[76px]">
        {/* Hero Section: Stitch Slate & Cobalt Surface (#EFF6FF) */}
        <section className="relative overflow-hidden bg-[#EFF6FF] border-b border-[#CBD5E1]/80 py-[10px]">
          {/* Subtle decorative pale-blue curved backdrop shape on right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-10 h-40 w-44 sm:-right-20 sm:h-48 sm:w-64 md:-right-24 md:-top-12 md:h-56 md:w-80 rounded-full bg-[#DBEAFE]/80"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="flex items-center justify-between gap-3 sm:gap-5 md:grid md:grid-cols-12 md:items-center md:gap-4">
              <div className="flex-1 min-w-0 md:col-span-8 text-left">
                <h1 className="font-montserrat text-[1.375rem] leading-[1.2] sm:text-3xl lg:text-[2.25rem] font-extrabold text-[#0F172A] tracking-tight">
                  Explore{" "}
                  <span className="text-[#1E40AF]">Opportunities</span>
                </h1>

                <p className="mt-1 sm:mt-1.5 max-w-2xl text-xs sm:text-sm text-[#475569] leading-relaxed">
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
        <section className="bg-[#FFFFFF] pt-5 sm:pt-6 border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              {/* Left: Segmented Type Tabs */}
              <div
                role="tablist"
                aria-label="Quick opportunity type filter"
                className="inline-flex w-full sm:w-auto items-center rounded-full border border-[#CBD5E1]/80 bg-[#F1F5F9] p-1 shrink-0"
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
                      className={`flex-1 sm:flex-initial rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[#1E40AF] text-white"
                          : "text-[#475569] hover:text-[#0F172A] hover:bg-white/70"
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
                    className="w-full pl-10 pr-4 py-2 text-sm rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] placeholder:text-[#64748B] hover:border-[#94A3B8] focus:border-[#1E40AF] focus:bg-[#FFFFFF] focus:ring-2 focus:ring-[#1E40AF]/15 outline-none transition-colors"
                  />
                </div>

                <select
                  aria-label="Filter by work mode"
                  value={selectedWorkMode}
                  onChange={(e) => setSelectedWorkMode(e.target.value)}
                  className="px-4 py-2 text-xs font-semibold rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] hover:border-[#94A3B8] outline-none focus:border-[#1E40AF] focus:bg-[#FFFFFF] focus:ring-2 focus:ring-[#1E40AF]/15 cursor-pointer shrink-0 transition-colors"
                >
                  <option value="all">All Work Modes</option>
                  <option value="on_site">On-Site</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            <hr className="mt-5 sm:mt-6 border-0 border-t border-transparent" />
          </div>
        </section>

        {/* Job Listing Section: Cool Slate Canvas (#F1F5F9) elevating Pure White (#FFFFFF) Cards */}
        <section className="bg-[#F1F5F9] pt-5 sm:pt-6 pb-8 sm:pb-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Listing Header */}
            
            {/* Cards Grid */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div key={idx} className="h-full pt-8">
                    <div className="h-44 rounded-xl rounded-tl-none bg-[#FFFFFF] border border-[#CBD5E1]/90 p-5 animate-pulse flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="size-10 rounded-lg bg-[#EFF6FF] shrink-0" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-2.5 bg-[#E2E8F0] rounded w-1/2" />
                            <div className="h-4 bg-[#CBD5E1] rounded w-3/4" />
                          </div>
                        </div>
                        <div className="h-3 bg-[#F1F5F9] rounded w-full" />
                        <div className="h-3 bg-[#F1F5F9] rounded w-4/5" />
                      </div>
                      <div className="pt-3 border-t border-[#E2E8F0] flex justify-between">
                        <div className="h-3 bg-[#F1F5F9] rounded w-1/2" />
                        <div className="h-3 bg-[#DBEAFE] rounded w-16" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : opportunities.length === 0 ? (
              <div className="rounded-xl border border-[#CBD5E1]/90 bg-[#FFFFFF] p-12 text-center max-w-lg mx-auto">
                <div className="size-14 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] flex items-center justify-center mx-auto mb-4">
                  <Briefcase className="size-7" />
                </div>
                <h2 className="font-montserrat text-lg font-bold text-[#0F172A] mb-2">
                  No Opportunities Found
                </h2>
                <p className="text-xs text-[#475569] mb-6 leading-relaxed">
                  We couldn&apos;t find any opportunities matching your current search or filter criteria. Try adjusting your keywords or filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedType("all");
                    setSelectedWorkMode("all");
                  }}
                  className="text-xs font-bold px-4 py-2 rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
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
