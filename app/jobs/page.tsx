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
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero Section: Pale Blue Surface (#F1F6FF) with clear top clearance below fixed navbar */}
        <section className="relative overflow-hidden bg-[#F1F6FF] border-b border-slate-200/70 pt-28 sm:pt-32 pb-10 sm:pb-12">
          {/* Subtle decorative pale-blue curved backdrop shape on right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-12 h-72 w-96 rounded-full bg-[#E5EFFF]/80 hidden md:block"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-12 md:items-center gap-6">
              <div className="md:col-span-8 text-center md:text-left">
                <h1 className="font-montserrat text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-slate-900 tracking-tight leading-tight">
                  Explore{" "}
                  <span className="text-[#004aad]">Opportunities</span>
                </h1>

                <p className="mt-2.5 max-w-2xl mx-auto md:mx-0 text-sm sm:text-base text-slate-600">
                  Kickstart your career with the right opportunities
                </p>
              </div>

              <div className="hidden md:flex md:col-span-4 justify-end items-center">
                <JobsHeroIllustration className="w-48 lg:w-64 h-auto shrink-0" />
              </div>
            </div>
          </div>
        </section>

        {/* Preserved Search & Filter Bar below hero on cool-grey surface */}
        <section className="bg-[#F8FAFC] pt-6 sm:pt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto bg-white p-2 sm:p-2.5 rounded-xl border border-[#E7EBF0] flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 flex items-center min-w-0">
                <Search
                  className="absolute left-3.5 size-4 text-slate-400 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search opportunities"
                  placeholder="Search by job title, company name, role, or tech stack..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-sm rounded-lg bg-[#F8FAFC] border border-transparent focus:border-[#004aad] focus:bg-white outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                <select
                  aria-label="Filter by job type"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#F8FAFC] border border-[#E7EBF0] text-slate-700 outline-none focus:border-[#004aad] cursor-pointer"
                >
                  <option value="all">All Types</option>
                  <option value="internship">Internship</option>
                  <option value="full_time">Full-Time</option>
                  <option value="part_time">Part-Time</option>
                  <option value="contract">Contract</option>
                </select>

                <select
                  aria-label="Filter by work mode"
                  value={selectedWorkMode}
                  onChange={(e) => setSelectedWorkMode(e.target.value)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#F8FAFC] border border-[#E7EBF0] text-slate-700 outline-none focus:border-[#004aad] cursor-pointer"
                >
                  <option value="all">All Work Modes</option>
                  <option value="on_site">On-Site</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Job Listing Section: Cool Light Grey (#F8FAFC) containing Pure White (#FFFFFF) Cards */}
        <section className="bg-[#F8FAFC] py-7 sm:py-9">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Listing Header */}
            <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
              <span className="text-sm font-bold text-slate-900">
                {opportunities.length}{" "}
                {opportunities.length === 1 ? "Opportunity" : "Opportunities"}{" "}
                Available
              </span>

              <div
                role="tablist"
                aria-label="Quick opportunity type filter"
                className="inline-flex items-center rounded-full border border-[#E7EBF0] bg-white p-1"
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
                      className={`rounded-full px-4 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[#004aad] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cards Grid */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={idx}
                    className="h-44 rounded-xl bg-white border border-[#E7EBF0] p-5 animate-pulse flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="size-10 rounded-lg bg-[#EFF6FF] shrink-0" />
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="h-2.5 bg-slate-200 rounded w-1/2" />
                            <div className="h-4 bg-slate-100 rounded-full w-16" />
                          </div>
                          <div className="h-4 bg-slate-200 rounded w-3/4" />
                        </div>
                      </div>
                      <div className="h-3 bg-slate-100 rounded w-full" />
                      <div className="h-3 bg-slate-100 rounded w-4/5" />
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex justify-between">
                      <div className="h-3 bg-slate-100 rounded w-1/2" />
                      <div className="h-3 bg-blue-100 rounded w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ) : opportunities.length === 0 ? (
              <div className="rounded-xl border border-[#E7EBF0] bg-white p-12 text-center max-w-lg mx-auto">
                <div className="size-14 rounded-xl bg-[#EFF6FF] text-[#004aad] flex items-center justify-center mx-auto mb-4">
                  <Briefcase className="size-7" />
                </div>
                <h2 className="font-montserrat text-lg font-bold text-slate-900 mb-2">
                  No Opportunities Found
                </h2>
                <p className="text-xs text-slate-500 mb-6 leading-relaxed">
                  We couldn&apos;t find any opportunities matching your current search or filter criteria. Try adjusting your keywords or filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedType("all");
                    setSelectedWorkMode("all");
                  }}
                  className="text-xs font-bold px-4 py-2 rounded-lg bg-[#004aad] text-white hover:bg-[#003087] transition-colors cursor-pointer"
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
