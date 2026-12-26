"use client"

import { useState, useEffect } from "react"
import SiteHeader from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { InternBotWidget } from "@/components/internbot-widget"
import {
  CourseCatalogCard,
  getCourseCategoryVisuals,
} from "@/components/courses/CourseCatalogCard"
import { Search, ArrowUpDown } from "lucide-react"

// Program shape returned from DB
type Program = {
  id: string
  slug: string
  title: string
  subtitle: string | null
  category: string | null
  duration_weeks: number
  batch_mode: "online" | "offline" | "hybrid"
  schedule: string | null
  location: string | null
  base_price?: number
  discounted_price?: number
  price_visible?: boolean
  can_enroll?: boolean
  is_popular?: boolean
  technologies?: Array<{ label: string }>
  card_image_url: string | null
  syllabus?: { viewUrl: string; downloadUrl: string } | null
}

export default function CoursesPage() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("All")
  const [selectedLevel, setSelectedLevel] = useState<string>("All")
  const [selectedTrack, setSelectedTrack] = useState<string>("")
  const [sortBy, setSortBy] = useState<"popular" | "rating" | "price-asc" | "price-desc">("popular")

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search)
      const track = sp.get("track")?.trim().toLowerCase() || ""
      const q = sp.get("search")?.trim() || sp.get("q")?.trim() || ""
      if (track) setSelectedTrack(track)
      if (q) setSearchQuery(q)
    }

    fetch("/api/programs")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setPrograms(res.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Derive unique categories from DB data
  const dbCategories = Array.from(
    new Set(programs.map((p) => p.category).filter(Boolean) as string[])
  )
  const categories = ["All", ...dbCategories]
  const levels = ["All", "Beginner", "Intermediate", "Advanced"]

  const anyPriceVisible = programs.some(
    (p) => p.price_visible === true && typeof p.discounted_price === "number" && p.discounted_price > 0
  )

  const filteredPrograms = programs
    .filter((p) => {
      const visuals = getCourseCategoryVisuals(p.category)
      const q = searchQuery.trim().toLowerCase()
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.subtitle ?? "").toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q) ||
        (p.technologies ?? []).some((t) => t.label.toLowerCase().includes(q))

      const matchesTrack =
        !selectedTrack ||
        (selectedTrack === "full-stack" &&
          (p.slug === "full-stack-mern" ||
            p.slug === "full-stack-python" ||
            p.slug.includes("full-stack")))

      const matchesCategory = selectedCategory === "All" || p.category === selectedCategory
      const matchesLevel = selectedLevel === "All" || visuals.level === selectedLevel

      return matchesSearch && matchesTrack && matchesCategory && matchesLevel
    })
    .sort((a, b) => {
      if (anyPriceVisible && sortBy === "price-asc") {
        return (a.discounted_price ?? Number.MAX_SAFE_INTEGER) - (b.discounted_price ?? Number.MAX_SAFE_INTEGER)
      }
      if (anyPriceVisible && sortBy === "price-desc") {
        return (b.discounted_price ?? 0) - (a.discounted_price ?? 0)
      }
      // "popular" and "rating" fallback to newest first (DB order)
      return 0
    })

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col font-sans">
      <SiteHeader />

      <main className="flex-grow pb-24">
        {/* Concise and Modern Header Banner */}
        <section className="bg-white border-b border-slate-200/60 pt-28 sm:pt-32 md:pt-36 pb-12 sm:pb-16 px-6 md:px-10">
          <div className="mx-auto max-w-[1280px]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <span className="inline-block bg-[#004aad]/10 text-[#004aad] text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider mb-2 ml-2">
                  Hybrid Cohorts
                </span>
                <h1 className="font-montserrat text-3xl sm:text-4xl ml-2 font-bold tracking-tight text-slate-900 leading-none">
                  Explore Programs
                </h1>
                <p className="mt-3 text-slate-500 max-w-xl text-sm ml-2 leading-relaxed font-medium">
                  Select a training cohort, master job-ready skills in our hybrid cohorts, and jumpstart your career with internships.
                </p>
              </div>

              {/* Minimalist Stats */}
              <div className="flex items-center gap-6 border border-slate-200/80 rounded-2xl p-4 bg-slate-50">
                <div className="text-left px-2">
                  <div className="text-xl font-bold text-slate-800">{loading ? "…" : `${programs.length}+`}</div>
                  <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider mt-0.5">Programs</div>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div className="text-left px-2">
                  <div className="text-xl font-bold text-slate-800">2.4k+</div>
                  <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider mt-0.5">Students</div>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div className="text-left px-2">
                  <div className="text-xl font-bold text-slate-800">100%</div>
                  <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider mt-0.5">Hybrid</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Filter & Search Bar Section */}
        <section className="mx-auto max-w-[1280px] px-6 md:px-10 mt-8">
          <div className="bg-white border border-slate-200/60 rounded-3xl p-5 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
              {/* Search Field */}
              <div className="relative w-full lg:max-w-md">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 size-4.5" />
                <input
                  type="text"
                  placeholder="Search programs, skills or mentors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#004aad] focus:ring-1 focus:ring-[#004aad]/20 rounded-full pl-11 pr-5 py-2.5 text-xs font-semibold outline-none transition-all placeholder:text-slate-400"
                />
              </div>

              {/* Sorting option */}
              <div className="flex items-center gap-3 w-full lg:w-auto justify-end">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap flex items-center gap-1">
                  <ArrowUpDown className="size-3" /> Sort By:
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-full px-3.5 py-2 text-[11px] font-semibold text-slate-600 outline-none cursor-pointer transition-colors"
                >
                  <option value="popular">Most Popular</option>
                  <option value="rating">Highest Rated</option>
                  {anyPriceVisible && (
                    <>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* Filter tags groups */}
            <div className="space-y-3">
              {/* Category Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 w-20">
                  Category:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-all ${selectedCategory === cat
                        ? "bg-[#004aad] text-white"
                        : "bg-slate-50 text-slate-600 border border-slate-200/80 hover:bg-slate-100"
                        }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Level Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 w-20">
                  Level:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {levels.map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setSelectedLevel(lvl)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-all ${selectedLevel === lvl
                        ? "bg-[#004aad] text-white"
                        : "bg-slate-50 text-slate-600 border border-slate-200/80 hover:bg-slate-100"
                        }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Results Info */}
        <section className="mx-auto max-w-[1280px] px-6 md:px-10 mt-6 flex flex-wrap justify-between items-center gap-3 text-[11px] font-semibold text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Showing <span className="text-slate-600 font-bold">{filteredPrograms.length}</span> of{" "}
              <span className="text-slate-600 font-bold">{programs.length}</span> courses
            </span>
            {selectedTrack === "full-stack" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e0f2fe] px-2.5 py-0.5 text-[10px] font-bold text-[#004aad]">
                Full Stack Tracks (MERN &amp; Python)
              </span>
            )}
          </div>
          {(selectedCategory !== "All" || selectedLevel !== "All" || searchQuery || selectedTrack) && (
            <button
              onClick={() => {
                setSelectedCategory("All")
                setSelectedLevel("All")
                setSelectedTrack("")
                setSearchQuery("")
                if (typeof window !== "undefined" && window.location.search) {
                  window.history.replaceState(null, "", "/courses")
                }
              }}
              className="text-[#004aad] hover:underline font-bold"
            >
              Reset Filters
            </button>
          )}
        </section>

        {/* Grid Section */}
        <section className="mx-auto max-w-[1280px] px-6 md:px-10 mt-10">
          {loading ? (
            <div className="grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-white rounded-[24px] p-3.5 border border-slate-200/60 shadow-sm animate-pulse">
                  <div className="h-40 rounded-[18px] bg-slate-200" />
                  <div className="pt-4 px-1 space-y-3">
                    <div className="h-4 bg-slate-200 rounded w-3/4" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                    <div className="h-8 bg-slate-100 rounded-full mt-4" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredPrograms.length === 0 ? (
            <div className="text-center py-16 bg-white border border-slate-200/60 rounded-3xl p-10 shadow-sm">
              <div className="text-3xl">🔍</div>
              <h3 className="font-montserrat text-base font-bold text-slate-700 mt-3">No Courses Found</h3>
              <p className="text-slate-400 text-[11px] mt-1">Try adjusting your filters or keywords.</p>
            </div>
          ) : (
            <div className="grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {filteredPrograms.map((p) => (
                <CourseCatalogCard key={p.id} program={p} />
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
      <InternBotWidget />
    </div>
  )
}
