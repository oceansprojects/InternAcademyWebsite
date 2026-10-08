"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Briefcase,
  Users,
  BarChart3,
  Award,
  Zap,
  Eye,
  ExternalLink,
  TrendingUp,
  Target,
  FileText,
  Search,
} from "lucide-react"
import SiteHeader from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { TrustedPartners } from "@/components/trusted-partners"
import { PLATFORM_STATS } from "@/constants/company-stats"

// ─── STICKY MINI-BAR ────────────────────────────────────────────────────────

function StickyBar() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const handler = () => setVisible(window.scrollY > 520)
    window.addEventListener("scroll", handler, { passive: true })
    return () => window.removeEventListener("scroll", handler)
  }, [])

  if (!visible) return null

  return (
    <div
      className="fixed top-[62px] left-0 right-0 z-40 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-2.5 shadow-sm backdrop-blur-md sm:px-8 pt-6"
      role="complementary"
      aria-label="Quick sign-up bar"
    >
      <p className="hidden text-sm font-semibold text-slate-700 sm:block">
        Hire job-ready interns from InternAcademy cohorts
      </p>
      <Link
        href="/company/login"
        className="ml-auto flex items-center gap-2 rounded-full bg-[#004aad] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003087] active:scale-95"
      >
        Login / Sign up
        <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

// ─── HERO ───────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section
      id="company-hero"
      className="relative w-full overflow-hidden bg-[#004aad] pt-28 sm:pt-24 md:pt-20 pb-14 sm:pb-20 lg:pb-24"
      aria-labelledby="company-hero-heading"
    >
      {/* Subtle grid overlay */}
      <div
        aria-hidden="true"
        className="hero-grid-bg pointer-events-none absolute inset-0 z-0 opacity-70"
      />

      <div className="relative z-10 mx-auto flex max-w-7xl min-h-[480px] flex-col md:flex-row items-center justify-between gap-10 px-4 sm:px-6 lg:px-10">
        {/* Text column */}
        <div className="order-2 md:order-1 flex w-full flex-col items-center md:items-start text-center md:text-left md:w-[52%]">
          <span className="mb-3 inline-flex items-center rounded-full border border-[#00aeef]/40 bg-[#00aeef]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#00aeef]">
            For Companies
          </span>

          <h1
            id="company-hero-heading"
            className="font-montserrat text-3xl sm:text-4xl md:text-[42px] lg:text-[50px] font-extrabold leading-[1.08] tracking-tight text-white"
          >
            Hire job-ready interns,{" "}
            <span className="text-[#2bbae9]">already proven</span> on real
            projects
          </h1>

          <p className="mt-4 max-w-lg font-inter text-sm sm:text-base leading-relaxed text-white/80">
            Post a role, receive applications from mentor-reviewed students, and
            track every candidate in one dashboard.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <Link
              href="/company/login"
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-[#004aad] shadow-lg transition-all duration-300 hover:bg-slate-50 hover:shadow-xl active:scale-95"
            >
              Login / Sign up
              <ArrowRight className="size-4" />
            </Link>
            <a
              href="#how-it-works"
              className="flex w-full sm:w-auto items-center justify-center rounded-full border border-white/40 px-7 py-3.5 text-sm font-bold text-white transition-all duration-300 hover:border-white/80 hover:bg-white/10 active:scale-95"
            >
              See how it works
            </a>
          </div>
        </div>

        {/* Image column */}
        <div className="order-1 md:order-2 relative flex w-full items-center justify-center md:w-[45%]">
          <div className="relative w-full max-w-[300px] sm:max-w-[380px] md:max-w-[480px]">
            <div className="relative overflow-hidden rounded-2xl border border-white/20 shadow-2xl">
              <Image
                src="/images/company-hero.jpg"
                alt="Indian hiring manager reviewing candidate profiles on a laptop in a Pune tech office"
                width={960}
                height={600}
                priority
                loading="eager"
                className="w-full h-auto object-cover"
              />
              <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
            </div>

            {/* Floating stat chip */}
            <div
              aria-label="Applications this week stat"
              className="hero-chip animate-hero-float-slow absolute -bottom-4 -left-4 z-20 flex items-center gap-2.5 rounded-full border border-white/30 bg-white/95 px-4 py-2.5 shadow-xl backdrop-blur-md"
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#004aad]">
                <TrendingUp className="size-4 text-white" />
              </div>
              <div>
                <p className="text-xs font-extrabold leading-none text-[#004aad]">
                  142 Applications
                </p>
                <p className="text-[10px] font-medium leading-none text-[#004aad]/70 mt-0.5">
                  this week
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── TRUST STATS STRIP ──────────────────────────────────────────────────────

function TrustStats() {
  return (
    <section
      className="border-b border-slate-200 bg-white py-8 sm:py-10"
      aria-label="Platform statistics"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {PLATFORM_STATS.map((stat) => (
            <div key={stat.key} className="flex flex-col items-center text-center sm:items-start sm:text-left">
              <dt className="sr-only">{stat.label}</dt>
              <dd className="font-montserrat text-2xl sm:text-3xl font-extrabold text-[#004aad]">
                {stat.value}
              </dd>
              <span className="mt-1 text-xs sm:text-sm font-semibold text-slate-700 leading-snug">
                {stat.label}
              </span>
              <span className="text-[11px] text-slate-500 leading-snug mt-0.5">
                {stat.sub}
              </span>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

// ─── WHAT YOU GET ────────────────────────────────────────────────────────────

const benefits = [
  {
    icon: FileText,
    title: "Post jobs and internships in minutes",
    desc: "A straightforward form to reach verified, mentor-reviewed candidates fast.",
  },
  {
    icon: Users,
    title: "Portfolio-backed candidates",
    desc: "Every applicant ships real projects during their cohort — not just coursework.",
  },
  {
    icon: BarChart3,
    title: "Applicant pipeline",
    desc: "Track every candidate through Applied → Shortlisted → Interviewed → Hired in one view.",
  },
  {
    icon: Award,
    title: "QR-verified certificates",
    desc: "Instantly verify any certificate by scanning a QR code — no third-party calls needed.",
  },
  {
    icon: TrendingUp,
    title: "Hiring analytics",
    desc: "See source quality, time-to-hire, and track conversion at each funnel stage.",
  },
  {
    icon: Target,
    title: "Direct access to cohort talent",
    desc: "Browse active cohorts and reach out to top students before they even apply.",
  },
]

function WhatYouGet() {
  return (
    <section
      id="what-you-get"
      className="scroll-mt-24 border-t border-slate-200/80 bg-slate-50/60 py-14 sm:py-20"
      aria-labelledby="wyg-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-10 sm:mb-14 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#004aad]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#004aad]">
            <Zap className="size-3.5" />
            What you get
          </span>
          <h2
            id="wyg-heading"
            className="mt-3 font-montserrat text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900"
          >
            Everything you need to hire with confidence
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
            Built for teams that value verified skills over padded résumés.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {benefits.map((b) => {
            const Icon = b.icon
            return (
              <div
                key={b.title}
                className="group rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-[#004aad]/20"
              >
                <div className="mb-4 flex size-11 items-center justify-center rounded-xl border border-[#004aad]/10 bg-[#004aad]/5 transition-transform duration-300 group-hover:scale-105">
                  <Icon className="size-5 text-[#004aad]" />
                </div>
                <h3 className="font-montserrat text-sm font-bold text-slate-900 leading-snug">
                  {b.title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {b.desc}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

// ─── ANALYTICS DASHBOARD PREVIEW ─────────────────────────────────────────────

function AnalyticsDashboard() {
  // Sample data — clearly labelled, no real data implied
  const kpis = [
    { label: "Total Applications", value: "284", delta: "+18 this week" },
    { label: "Active Postings", value: "6", delta: "2 closing soon" },
    { label: "Shortlisted", value: "47", delta: "16.5% rate" },
    { label: "Hired", value: "12", delta: "this cycle" },
  ]

  // Line chart — 30-day application trend (sample)
  const lineData = [4,6,5,8,11,9,14,12,16,13,18,15,20,17,22,19,24,21,26,23,27,25,29,28,30,27,31,29,33,32]
  const maxLine = Math.max(...lineData)
  const chartW = 320
  const chartH = 80
  const pts = lineData
    .map((v, i) => {
      const x = (i / (lineData.length - 1)) * chartW
      const y = chartH - (v / maxLine) * chartH
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")

  // Funnel data
  const funnel = [
    { stage: "Applied", count: 284, pct: 100 },
    { stage: "Shortlisted", count: 47, pct: 17 },
    { stage: "Interviewed", count: 28, pct: 10 },
    { stage: "Offered", count: 14, pct: 5 },
  ]

  // Bar chart: enrolments by track
  const tracks = [
    { name: "Full Stack", count: 68 },
    { name: "Data Analyst", count: 42 },
    { name: "Data Eng.", count: 31 },
    { name: "UI/UX", count: 27 },
  ]
  const maxTrack = Math.max(...tracks.map((t) => t.count))

  // Top cities & colleges
  const topCities = [
    { name: "Pune", count: 81 },
    { name: "Bengaluru", count: 64 },
    { name: "Mumbai", count: 47 },
    { name: "Hyderabad", count: 38 },
    { name: "New Delhi", count: 29 },
  ]
  const topColleges = [
    { name: "PICT", count: 44 },
    { name: "COEP", count: 37 },
    { name: "VIT Pune", count: 29 },
    { name: "RV College", count: 22 },
    { name: "DTU", count: 18 },
  ]
  const maxCity = topCities[0].count

  return (
    <section
      id="analytics"
      className="scroll-mt-24 border-t border-slate-200/80 bg-white py-14 sm:py-20"
      aria-labelledby="analytics-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Left copy */}
          <div className="lg:col-span-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#004aad]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#004aad]">
              <Eye className="size-3.5" />
              Hiring analytics
            </span>
            <h2
              id="analytics-heading"
              className="mt-3 font-montserrat text-2xl sm:text-3xl lg:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight"
            >
              See exactly where every candidate stands
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              A single dashboard gives your team full visibility—from first
              application to final offer.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Real-time funnel breakdown at every stage",
                "Track by college, city, and cohort track",
                "Download shortlist as CSV in one click",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">
              Sample data — illustrative only
            </div>
          </div>

          {/* Dashboard preview */}
          <div className="lg:col-span-8">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-[0_8px_32px_rgba(15,23,42,0.06)]">
              {/* Header bar */}
              <div className="mb-5 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Hiring Dashboard · Sample Data
                </p>
                <div className="flex gap-1.5">
                  <span className="size-2.5 rounded-full bg-red-300" />
                  <span className="size-2.5 rounded-full bg-amber-300" />
                  <span className="size-2.5 rounded-full bg-emerald-300" />
                </div>
              </div>

              {/* KPI cards */}
              <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {kpis.map((k) => (
                  <div
                    key={k.label}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {k.label}
                    </p>
                    <p className="mt-1 font-montserrat text-2xl font-extrabold text-[#004aad]">
                      {k.value}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{k.delta}</p>
                  </div>
                ))}
              </div>

              {/* Line chart + Funnel */}
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Line chart */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-[11px] font-semibold text-slate-600">
                    Applications — last 30 days
                  </p>
                  <svg
                    viewBox={`0 0 ${chartW} ${chartH + 10}`}
                    width="100%"
                    aria-hidden="true"
                    className="overflow-visible"
                  >
                    <defs>
                      <linearGradient id="line-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#004aad" stopOpacity="0.15" />
                        <stop offset="100%" stopColor="#004aad" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {/* Fill area */}
                    <polygon
                      points={`0,${chartH} ${pts} ${chartW},${chartH}`}
                      fill="url(#line-fill)"
                    />
                    {/* Line */}
                    <polyline
                      points={pts}
                      fill="none"
                      stroke="#004aad"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    {/* Last dot */}
                    <circle
                      cx={(((lineData.length - 1) / (lineData.length - 1)) * chartW).toFixed(1)}
                      cy={(chartH - (lineData[lineData.length - 1] / maxLine) * chartH).toFixed(1)}
                      r="3.5"
                      fill="#004aad"
                    />
                  </svg>
                </div>

                {/* Funnel */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-[11px] font-semibold text-slate-600">
                    Applicant funnel
                  </p>
                  <div className="space-y-2">
                    {funnel.map((f, i) => {
                      const colors = ["bg-[#004aad]", "bg-[#0066cc]", "bg-[#0083ff]", "bg-[#4db3ff]"]
                      return (
                        <div key={f.stage}>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[10px] font-semibold text-slate-600">
                              {f.stage}
                            </span>
                            <span className="text-[10px] font-bold text-slate-800">
                              {f.count}
                            </span>
                          </div>
                          <div className="h-3 w-full rounded-full bg-slate-100">
                            <div
                              className={`h-3 rounded-full ${colors[i]} transition-all duration-700`}
                              style={{ width: `${f.pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Bar chart + lists */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {/* Bar chart */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-[11px] font-semibold text-slate-600">
                    Enrolments by track
                  </p>
                  <div className="space-y-2.5">
                    {tracks.map((t) => (
                      <div key={t.name}>
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-[10px] font-medium text-slate-600">{t.name}</span>
                          <span className="text-[10px] font-bold text-slate-800">{t.count}</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100">
                          <div
                            className="h-2 rounded-full bg-[#00aeef]"
                            style={{ width: `${(t.count / maxTrack) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top cities */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-[11px] font-semibold text-slate-600">
                    Top applicant cities
                  </p>
                  <ol className="space-y-2">
                    {topCities.map((c, i) => (
                      <li key={c.name} className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-slate-400 w-3">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[10px] font-medium text-slate-700 truncate">{c.name}</span>
                            <span className="text-[10px] text-slate-500 ml-1">{c.count}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100">
                            <div
                              className="h-1.5 rounded-full bg-[#004aad]/60"
                              style={{ width: `${(c.count / maxCity) * 100}%` }}
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Top colleges */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-[11px] font-semibold text-slate-600">
                    Top applicant colleges
                  </p>
                  <ol className="space-y-2">
                    {topColleges.map((c, i) => (
                      <li key={c.name} className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-slate-400 w-3">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[10px] font-medium text-slate-700 truncate">{c.name}</span>
                            <span className="text-[10px] text-slate-500 ml-1">{c.count}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100">
                            <div
                              className="h-1.5 rounded-full bg-emerald-400"
                              style={{ width: `${(c.count / topColleges[0].count) * 100}%` }}
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── HOW IT WORKS ─────────────────────────────────────────────────────────────

const steps = [
  {
    step: "01",
    title: "Create account",
    desc: "Sign up with your company email. Approval takes under 24 hours.",
    icon: FileText,
  },
  {
    step: "02",
    title: "Post a role",
    desc: "Fill in the role, required skills, and timeline. Reach reviewed candidates immediately.",
    icon: Briefcase,
  },
  {
    step: "03",
    title: "Review and shortlist",
    desc: "Browse portfolio-backed profiles, move candidates through your pipeline, and schedule interviews.",
    icon: Search,
  },
  {
    step: "04",
    title: "Hire and certify",
    desc: "Confirm your hire. InternAcademy issues a QR-verifiable internship certificate.",
    icon: Award,
  },
]

function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 border-t border-slate-200/80 bg-slate-50/60 py-14 sm:py-20"
      aria-labelledby="hiw-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-10 sm:mb-14 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#004aad]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#004aad]">
            Process
          </span>
          <h2
            id="hiw-heading"
            className="mt-3 font-montserrat text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900"
          >
            How it works for companies
          </h2>
        </div>

        <div className="relative grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {/* Connector line (desktop) */}
          <div
            aria-hidden="true"
            className="absolute top-[52px] left-[calc(12.5%+24px)] right-[calc(12.5%+24px)] hidden h-[2px] bg-gradient-to-r from-[#004aad]/20 via-[#004aad]/40 to-[#004aad]/20 lg:block"
          />

          {steps.map((s) => {
            const Icon = s.icon
            return (
              <div key={s.step} className="flex flex-col items-center text-center sm:items-start sm:text-left lg:items-center lg:text-center">
                <div className="relative mb-5 flex size-[52px] items-center justify-center rounded-full border-2 border-[#004aad] bg-white shadow-md">
                  <Icon className="size-5 text-[#004aad]" />
                  <span className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-[#004aad] text-[9px] font-extrabold text-white">
                    {s.step}
                  </span>
                </div>
                <h3 className="font-montserrat text-base font-bold text-slate-900">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-[220px]">
                  {s.desc}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

// ─── CANDIDATE PREVIEW ───────────────────────────────────────────────────────

function CandidatePreview() {
  const skills = ["React", "Node.js", "PostgreSQL", "TailwindCSS", "Git"]

  return (
    <section
      id="candidate-preview"
      className="scroll-mt-24 border-t border-slate-200/80 bg-white py-14 sm:py-20"
      aria-labelledby="cp-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Candidate card */}
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#004aad]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#004aad] mb-4 block w-fit">
              Example candidate card
            </span>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.06)]">
              {/* Header */}
              <div className="flex items-start gap-3 mb-4">
                <div className="size-12 rounded-full bg-gradient-to-br from-[#004aad] to-[#00aeef] flex items-center justify-center text-white font-bold text-lg shrink-0 select-none">
                  A
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-montserrat text-base font-bold text-slate-900 leading-none">
                    Aarav Sharma
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">PICT, Pune · Full-Stack Web Dev</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <CheckCircle2 className="size-3" />
                      Certificate verified
                    </span>
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div className="mb-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-[#004aad]/20 bg-[#004aad]/5 px-2.5 py-0.5 text-[11px] font-semibold text-[#004aad]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              {/* Links */}
              <div className="mb-5 flex items-center gap-3">
                <a
                  href="#"
                  aria-label="Aarav Sharma GitHub profile"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-[#004aad] transition-colors"
                >
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
                  GitHub
                </a>
                <a
                  href="#"
                  aria-label="Aarav Sharma portfolio"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-[#004aad] transition-colors"
                >
                  <ExternalLink className="size-3.5" />
                  Portfolio
                </a>
              </div>

              <button
                type="button"
                className="w-full rounded-full bg-[#004aad] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003087] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#004aad] focus-visible:outline-offset-2"
              >
                Shortlist candidate
              </button>
            </div>
          </div>

          {/* Image */}
          <div className="lg:col-span-7">
            <h2
              id="cp-heading"
              className="font-montserrat text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 mb-4"
            >
              Every profile comes with real work, not just a résumé
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6 max-w-lg">
              Candidates graduate with at least two shipped projects and a
              mentor-reviewed codebase. You see the work before the interview.
            </p>
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 shadow-lg">
              <Image
                src="/images/interview-room.jpg"
                alt="Two interviewers and a college student in a meeting room, mid-conversation"
                width={800}
                height={600}
                loading="lazy"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────

const faqs = [
  {
    q: "Is there a cost to post a role?",
    a: "Posting a role is currently free for verified company accounts. Premium features such as priority listing and direct outreach to cohort students may be available in future plans.",
  },
  {
    q: "Who can apply to the roles I post?",
    a: "Only students who are enrolled in or have completed an InternAcademy cohort can apply. Every applicant has been through a structured, mentor-led program.",
  },
  {
    q: "How are candidates vetted?",
    a: "Each student completes real projects under industry-mentor supervision, receives weekly code reviews, and must meet a minimum portfolio standard before they can apply externally.",
  },
  {
    q: "How do I track applicants?",
    a: "Your company dashboard shows every application in a Kanban-style pipeline. Move candidates through Applied, Shortlisted, Interviewed, and Offered stages; add notes; and download the list at any time.",
  },
  {
    q: "How do I contact support?",
    a: "Email us at info@internacademy.co.in or use the contact form in your dashboard. We respond within one business day.",
  },
]

function FAQ() {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <section
      id="faq"
      className="scroll-mt-24 border-t border-slate-200/80 bg-slate-50/60 py-14 sm:py-20"
      aria-labelledby="faq-heading"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="mb-10 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#004aad]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#004aad]">
            FAQ
          </span>
          <h2
            id="faq-heading"
            className="mt-3 font-montserrat text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900"
          >
            Common questions
          </h2>
        </div>

        <dl className="space-y-3">
          {faqs.map((item, i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
            >
              <dt>
                <button
                  type="button"
                  id={`faq-q-${i}`}
                  aria-expanded={open === i}
                  aria-controls={`faq-a-${i}`}
                  onClick={() => setOpen(open === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 rounded-xl px-5 py-4 text-left text-sm font-semibold text-slate-900 transition-colors hover:text-[#004aad] focus-visible:outline-2 focus-visible:outline-[#004aad] focus-visible:outline-offset-2"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-slate-400 transition-transform duration-200 ${open === i ? "rotate-180 text-[#004aad]" : ""}`}
                  />
                </button>
              </dt>
              <dd
                id={`faq-a-${i}`}
                role="region"
                aria-labelledby={`faq-q-${i}`}
                hidden={open !== i}
                className="px-5 pb-4 text-sm text-slate-600 leading-relaxed"
              >
                {item.a}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

// ─── FINAL CTA BAND ─────────────────────────────────────────────────────────

function FinalCtaBand() {
  return (
    <section
      className="relative overflow-hidden py-20 sm:py-28"
      aria-labelledby="final-cta-heading"
    >
      {/* Background image with overlay */}
      <Image
        src="/images/campus-lab.jpg"
        alt=""
        aria-hidden="true"
        fill
        className="object-cover object-center"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-[#003087]/80" aria-hidden="true" />

      {/* Content */}
      <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 text-center">
        <span className="inline-flex items-center rounded-full border border-[#00aeef]/40 bg-[#00aeef]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#00aeef] mb-4">
          Start today
        </span>
        <h2
          id="final-cta-heading"
          className="font-montserrat text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight"
        >
          Start hiring today
        </h2>
        <p className="mt-4 text-base text-white/80 leading-relaxed max-w-xl mx-auto">
          Join hundreds of companies already sourcing from InternAcademy cohorts.
          Post your first role in minutes.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/company/login"
            className="flex items-center gap-2 rounded-full bg-white px-8 py-3.5 text-sm font-bold text-[#004aad] shadow-lg transition-all hover:bg-slate-50 hover:shadow-xl active:scale-95"
          >
            Login / Sign up
            <ArrowRight className="size-4" />
          </Link>
          <a
            href="mailto:info@internacademy.co.in"
            className="flex items-center gap-2 rounded-full border border-white/40 px-7 py-3.5 text-sm font-bold text-white transition-all hover:border-white/80 hover:bg-white/10 active:scale-95"
          >
            Talk to us
          </a>
        </div>
      </div>
    </section>
  )
}

// ─── PAGE ASSEMBLY ───────────────────────────────────────────────────────────

export default function CompanyPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <StickyBar />
      <main>
        <Hero />
        <TrustStats />
        <WhatYouGet />
        <AnalyticsDashboard />
        <HowItWorks />
        <CandidatePreview />
        <TrustedPartners />
        <FAQ />
        <FinalCtaBand />
      </main>
      <SiteFooter />
    </div>
  )
}
