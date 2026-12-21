"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  FileText,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ProgramForm, {
  type SlugCheckState,
} from "@/components/admin/programs/ProgramForm";
import {
  checkProgramSlugApi,
  createProgram,
  getPrograms,
} from "@/services/program.api";
import { testSyllabusUrlApi } from "@/services/program-domain.api";
import { validateSyllabusUrl } from "@/lib/syllabus";

const SCHEDULE_PRESETS = [
  "Weekdays (Mon–Fri)",
  "Weekends (Sat–Sun)",
  "Flexible",
];

const LEVEL_PRESETS = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Beginner to Intermediate",
];

export default function NewProgramPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [categories, setCategories] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [detectedLocalSyllabus, setDetectedLocalSyllabus] = useState<string | null>(
    null
  );
  const [slugCheck, setSlugCheck] = useState<SlugCheckState>({
    checking: false,
    available: null,
    validFormat: true,
  });

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [testingLink, setTestingLink] = useState(false);
  const [testResult, setTestResult] = useState<{
    reachable: boolean;
    message: string;
  } | null>(null);

  const [basicInfo, setBasicInfo] = useState({
    slug: "",
    title: "",
    subtitle: "",
    category: "",
    duration_weeks: 24,
    batch_mode: "offline" as "offline" | "online" | "hybrid",
    schedule: "Weekends (Sat–Sun)",
    location: "Online",
    base_price: 0,
    discounted_price: 0,
    syllabus_url: "",
    card_image_url: "",
    show_price: null as boolean | null,
    meta_title: "",
    meta_description: "",
    cohort_start: "",
    is_popular: false,
  });

  const rawSyllabusCheck = validateSyllabusUrl(basicInfo.syllabus_url);
  const syllabusCheck =
    basicInfo.syllabus_url.trim() === "#"
      ? {
          valid: false,
          normalized: null,
          error: "Placeholder '#' is not allowed. Leave blank or paste a valid URL.",
        }
      : rawSyllabusCheck;
  const computedSyllabusSource: "url" | "local" | "none" =
    syllabusCheck.valid && syllabusCheck.normalized
      ? "url"
      : detectedLocalSyllabus
      ? "local"
      : "none";

  const isZeroPrice =
    Number(basicInfo.base_price) <= 0 || Number(basicInfo.discounted_price) <= 0;

  const hasUnsavedChanges = Boolean(
    basicInfo.title.trim() ||
      basicInfo.slug.trim() ||
      basicInfo.subtitle.trim() ||
      basicInfo.syllabus_url.trim()
  );

  const step1Errors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!basicInfo.title.trim() || basicInfo.title.trim().length < 2) {
      errs.title = "Program title must be at least 2 characters.";
    }
    if (!basicInfo.slug.trim()) {
      errs.slug = "Slug is required.";
    } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(basicInfo.slug.trim())) {
      errs.slug = "Slug can only contain lowercase letters, numbers, and hyphens.";
    } else if (slugCheck.available === false) {
      errs.slug = "This slug is already in use.";
    }
    if (
      !Number.isFinite(Number(basicInfo.duration_weeks)) ||
      Number(basicInfo.duration_weeks) < 1
    ) {
      errs.duration_weeks = "Duration must be at least 1 week.";
    }
    if (Number(basicInfo.discounted_price) > Number(basicInfo.base_price)) {
      errs.discounted_price = "Discounted price cannot exceed base price.";
    }
    return errs;
  }, [basicInfo, slugCheck.available]);

  const step1Valid =
    Object.keys(step1Errors).length === 0 && !slugCheck.checking;

  useEffect(() => {
    async function loadMeta() {
      try {
        const res = await getPrograms();
        const items = Array.isArray(res.data) ? res.data : [];

        const uniqueCategories = Array.from(
          new Set<string>(
            items
              .map((p: { category?: string | null }) => p.category)
              .filter(
                (c: unknown): c is string =>
                  typeof c === "string" && c.trim().length > 0
              )
          )
        ).sort();

        const uniqueLocations = Array.from(
          new Set<string>(
            items
              .map((p: { location?: string | null }) => p.location)
              .filter(
                (l: unknown): l is string =>
                  typeof l === "string" && l.trim().length > 0
              )
          )
        ).sort();

        setCategories(uniqueCategories);
        setLocations(uniqueLocations);
      } catch (err) {
        console.error("Failed to load program metadata:", err);
      }
    }

    loadMeta();
  }, []);

  useEffect(() => {
    const slug = basicInfo.slug.trim().toLowerCase();
    if (!slug) {
      setSlugCheck({ checking: false, available: null, validFormat: true });
      setDetectedLocalSyllabus(null);
      return;
    }

    const timer = setTimeout(async () => {
      setSlugCheck((prev) => ({ ...prev, checking: true }));
      const res = await checkProgramSlugApi(slug, undefined, basicInfo.title);
      setSlugCheck({
        checking: false,
        available: res.available,
        validFormat: res.validFormat,
      });
      setDetectedLocalSyllabus(res.detected_local_syllabus ?? null);
    }, 300);

    return () => clearTimeout(timer);
  }, [basicInfo.slug, basicInfo.title]);

  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (!hasUnsavedChanges || loading) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges, loading]);

  async function handleTestLink() {
    if (!syllabusCheck.valid || !syllabusCheck.normalized) {
      toast.error(syllabusCheck.error || "Enter a valid syllabus URL first.");
      return;
    }
    setTestingLink(true);
    setTestResult(null);
    try {
      const res = await testSyllabusUrlApi(basicInfo.syllabus_url.trim());
      if (!res.success || !res.data) {
        setTestResult({
          reachable: false,
          message: res.message || "Unable to verify link.",
        });
        return;
      }
      const reachable = res.data.status >= 200 && res.data.status < 400;
      const typeLabel = res.data.contentType
        ? ` (${res.data.contentType.split(";")[0]})`
        : "";
      setTestResult({
        reachable,
        message: `HTTP ${res.data.status}${typeLabel} — ${
          reachable
            ? "Link responded cleanly."
            : `Remote server returned HTTP ${res.data.status}.`
        }`,
      });
    } catch {
      setTestResult({
        reachable: false,
        message: "Failed to run server link check.",
      });
    } finally {
      setTestingLink(false);
    }
  }

  function applyLevelPreset(levelLabel: string) {
    const existing = String(basicInfo.subtitle || "").trim();
    const cleaned = existing.replace(
      /^(Beginner to Intermediate|Beginner|Intermediate|Advanced)\s*[•\-–—:]?\s*/i,
      ""
    );
    const nextSubtitle = cleaned ? `${levelLabel} • ${cleaned}` : levelLabel;
    setBasicInfo((prev) => ({ ...prev, subtitle: nextSubtitle }));
  }

  const uniqueLocations = Array.from(
    new Set([
      "Online",
      "Pune",
      "Chhatrapati Sambhajinagar",
      ...locations.map((l) => l.trim()).filter(Boolean),
    ])
  );
  const currentLocation = basicInfo.location.trim();
  const isCustomLocation =
    currentLocation !== "" && !uniqueLocations.includes(currentLocation);
  const currentSchedule = basicInfo.schedule.trim();
  const isCustomSchedule =
    currentSchedule !== "" && !SCHEDULE_PRESETS.includes(currentSchedule);

  const handleSubmit = async (publishNow: boolean) => {
    setError(null);
    setFieldErrors({});

    if (!step1Valid) {
      setStep(1);
      toast.error("Please complete the required Step 1 fields.");
      return;
    }

    if (!syllabusCheck.valid) {
      setError(syllabusCheck.error || "Please fix the invalid Syllabus URL.");
      toast.error(syllabusCheck.error || "Please fix the invalid Syllabus URL.");
      return;
    }

    setLoading(true);
    try {
      const response = await createProgram({
        ...basicInfo,
        title: basicInfo.title.trim(),
        slug: basicInfo.slug.trim().toLowerCase(),
        syllabus_url: basicInfo.syllabus_url.trim(),
        syllabus_source: computedSyllabusSource,
        meta_title:
          basicInfo.meta_title.trim() ||
          `${basicInfo.title.trim()} | InternAcademy`,
        meta_description:
          basicInfo.meta_description.trim() ||
          basicInfo.subtitle.trim() ||
          undefined,
        is_published: publishNow,
      });

      if (!response.success) {
        if (response.errors) {
          const mapped: Record<string, string> = {};
          for (const [k, msgs] of Object.entries(response.errors)) {
            if (msgs && msgs.length > 0) mapped[k] = msgs[0];
          }
          setFieldErrors(mapped);
        }
        setError(response.message);
        toast.error(response.message);
        return;
      }

      toast.success(
        publishNow
          ? "Program created and published!"
          : "Program saved as draft!"
      );
      router.push(`/admin/programs/${response.data.id}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to create program";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl pb-24">
      {/* Header */}
      <div className="mb-6">
        <button
          type="button"
          onClick={() => router.push("/admin/programs")}
          className="mb-4 flex items-center gap-2 text-sm text-gray-600 transition-colors hover:text-gray-900"
        >
          <ArrowLeft size={18} />
          <span>Back to Programs</span>
        </button>
        <div className="flex items-center gap-3 mb-2">
          <Sparkles className="text-blue-600" size={28} />
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Create New Program
          </h1>
        </div>
        <p className="text-sm text-gray-600">
          Set up the program essentials in two quick steps, then add modules and projects in the course dashboard.
        </p>

        {/* Step Indicator */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
              step === 1
                ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-200"
                : "border-gray-200 bg-white hover:bg-gray-50"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                step === 1
                  ? "bg-blue-600 text-white"
                  : step1Valid
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {step > 1 && step1Valid ? <Check className="h-4 w-4" /> : "1"}
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                Step 1 of 2
              </p>
              <p className="text-sm font-semibold text-gray-900">
                Essentials &amp; Pricing
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (step1Valid) setStep(2);
              else toast.error("Fill in the required Step 1 fields first.");
            }}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
              step === 2
                ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-200"
                : "border-gray-200 bg-white hover:bg-gray-50"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                step === 2
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              2
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Step 2 of 2
              </p>
              <p className="text-sm font-semibold text-gray-900">
                Delivery, Syllabus &amp; Publish
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700"
        >
          <AlertTriangle size={18} className="shrink-0" />
          <span className="text-sm">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="ml-auto"
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* STEP 1: Essentials Only */}
      {step === 1 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Program Essentials
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Start with title, category, duration, mode, and fee. Everything else comes next.
            </p>
          </div>

          <ProgramForm
            form={basicInfo}
            setForm={setBasicInfo}
            categories={categories}
            locations={locations}
            errors={{ ...fieldErrors, ...(basicInfo.title || basicInfo.slug ? step1Errors : {}) }}
            slugCheck={slugCheck}
            syncDiscountOnBase={true}
            showSecondaryFields={false}
          />
        </div>
      )}

      {/* STEP 2: Delivery, Syllabus & Advanced */}
      {step === 2 && (
        <div className="space-y-6">
          {/* Delivery & Schedule */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-5">
            <h2 className="text-lg font-semibold text-gray-900">
              Delivery &amp; Level
            </h2>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="new-subtitle" className="text-sm font-semibold text-gray-800">
                  Level &amp; Short Subtitle
                </Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-gray-500">Level:</span>
                  {LEVEL_PRESETS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => applyLevelPreset(lvl)}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        basicInfo.subtitle.toLowerCase().startsWith(lvl.toLowerCase())
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <Input
                id="new-subtitle"
                value={basicInfo.subtitle}
                onChange={(e) =>
                  setBasicInfo((prev) => ({ ...prev, subtitle: e.target.value }))
                }
                placeholder="e.g., Beginner to Intermediate • Build production full-stack applications"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <Label htmlFor="new-schedule-select" className="mb-1.5 block text-sm font-semibold text-gray-800">
                  Schedule
                </Label>
                <select
                  id="new-schedule-select"
                  value={
                    SCHEDULE_PRESETS.includes(currentSchedule)
                      ? currentSchedule
                      : currentSchedule
                      ? "__custom__"
                      : ""
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    setBasicInfo((prev) => ({
                      ...prev,
                      schedule: v === "__custom__" ? "Evening Batch" : v,
                    }));
                  }}
                  className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900"
                >
                  <option value="">Select schedule preset...</option>
                  {SCHEDULE_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                  <option value="__custom__">Custom schedule...</option>
                </select>
                {(isCustomSchedule || currentSchedule === "Evening Batch") && (
                  <Input
                    aria-label="Custom schedule"
                    className="mt-2"
                    value={basicInfo.schedule}
                    onChange={(e) =>
                      setBasicInfo((prev) => ({ ...prev, schedule: e.target.value }))
                    }
                    placeholder="Enter custom schedule..."
                  />
                )}
              </div>

              <div>
                <Label htmlFor="new-location-select" className="mb-1.5 block text-sm font-semibold text-gray-800">
                  Location
                </Label>
                <select
                  id="new-location-select"
                  value={
                    uniqueLocations.includes(currentLocation)
                      ? currentLocation
                      : currentLocation
                      ? "__custom__"
                      : ""
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    setBasicInfo((prev) => ({
                      ...prev,
                      location: v === "__custom__" ? "Mumbai" : v,
                    }));
                  }}
                  className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900"
                >
                  <option value="">Select location...</option>
                  {uniqueLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                  <option value="__custom__">Other location...</option>
                </select>
                {isCustomLocation && (
                  <Input
                    aria-label="Custom location"
                    className="mt-2"
                    value={basicInfo.location}
                    onChange={(e) =>
                      setBasicInfo((prev) => ({ ...prev, location: e.target.value }))
                    }
                    placeholder="Enter city / campus..."
                  />
                )}
              </div>
            </div>
          </div>

          {/* Syllabus PDF */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="new-syllabus-url" className="text-base font-semibold text-gray-900">
                Syllabus PDF URL
              </Label>
              <div className="flex items-center gap-2">
                {!syllabusCheck.valid ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                    <AlertTriangle className="size-3.5" />
                    Invalid URL
                  </span>
                ) : computedSyllabusSource === "url" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="size-3.5" />
                    Using URL
                  </span>
                ) : detectedLocalSyllabus ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    <FileText className="size-3.5" />
                    Auto-detected: {detectedLocalSyllabus}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    No syllabus; button hidden
                  </span>
                )}
                <span className="text-[11px] font-mono text-slate-400">
                  source: {computedSyllabusSource}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Input
                id="new-syllabus-url"
                value={basicInfo.syllabus_url}
                onChange={(e) => {
                  setTestResult(null);
                  setBasicInfo((prev) => ({
                    ...prev,
                    syllabus_url: e.target.value,
                  }));
                }}
                placeholder="https://drive.google.com/file/d/<id>/view or https://.../syllabus.pdf"
                aria-invalid={!syllabusCheck.valid}
                className="flex-1 min-w-[240px]"
              />
              {syllabusCheck.valid && syllabusCheck.normalized && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestLink}
                  disabled={testingLink}
                >
                  {testingLink ? (
                    <Loader2 className="size-4 mr-1.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-4 mr-1.5" />
                  )}
                  Test Link
                </Button>
              )}
            </div>

            {!syllabusCheck.valid && (
              <p className="text-xs font-medium text-red-600 flex items-center gap-1.5">
                <AlertTriangle className="size-3.5" />
                {syllabusCheck.error}
              </p>
            )}

            {testResult && (
              <p
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  testResult.reachable ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {testResult.reachable ? (
                  <CheckCircle2 className="size-3.5" />
                ) : (
                  <AlertTriangle className="size-3.5" />
                )}
                {testResult.message}
              </p>
            )}

            <p className="text-xs text-slate-500">
              Paste a direct <code>.pdf</code> link or Google Drive link. Leave empty to auto-use a PDF from the syllabus folder if one matches.
            </p>
          </div>

          {/* Publishing & ₹0 warning */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-gray-900">
              Visibility &amp; Pricing Check
            </h3>

            {isZeroPrice && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <p className="font-semibold">
                    Price is ₹0, set a fee before publishing
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    You can save this course as a Draft now or go back to Step 1 to enter the program fees.
                  </p>
                </div>
              </div>
            )}

            <label className="flex items-center gap-2.5 text-sm font-medium text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={basicInfo.is_popular}
                onChange={(e) =>
                  setBasicInfo((prev) => ({
                    ...prev,
                    is_popular: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-gray-300 text-blue-600"
              />
              <span>Highlight as Popular Program</span>
            </label>
          </div>

          {/* Collapsed Advanced & SEO */}
          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              aria-expanded={advancedOpen}
              className="flex w-full items-center justify-between px-6 py-4 text-left"
            >
              <div>
                <h3 className="text-base font-semibold text-gray-900">
                  Advanced &amp; SEO
                </h3>
                <p className="text-xs text-gray-500">
                  Card image, cohort start date, and search engine metadata (optional).
                </p>
              </div>
              <ChevronDown
                className={`size-5 text-gray-500 transition-transform ${
                  advancedOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {advancedOpen && (
              <div className="border-t border-gray-100 p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="new-price-visibility">Price visibility</Label>
                    <select
                      id="new-price-visibility"
                      value={
                        basicInfo.show_price === true
                          ? "true"
                          : basicInfo.show_price === false
                          ? "false"
                          : "null"
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        setBasicInfo((prev) => ({
                          ...prev,
                          show_price:
                            v === "true" ? true : v === "false" ? false : null,
                        }));
                      }}
                      className="mt-1 flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900"
                    >
                      <option value="null">Follow site setting (default)</option>
                      <option value="true">Always show</option>
                      <option value="false">Always hide</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="new-card-image">Card Image URL</Label>
                    <Input
                      id="new-card-image"
                      value={basicInfo.card_image_url}
                      onChange={(e) =>
                        setBasicInfo((prev) => ({
                          ...prev,
                          card_image_url: e.target.value,
                        }))
                      }
                      placeholder="/images/courses/... or https://..."
                    />
                  </div>
                  <div>
                    <Label htmlFor="new-cohort-start">Cohort Start Date</Label>
                    <Input
                      id="new-cohort-start"
                      type="datetime-local"
                      value={basicInfo.cohort_start}
                      onChange={(e) =>
                        setBasicInfo((prev) => ({
                          ...prev,
                          cohort_start: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="new-meta-title">Meta Title</Label>
                  <Input
                    id="new-meta-title"
                    value={basicInfo.meta_title}
                    onChange={(e) =>
                      setBasicInfo((prev) => ({
                        ...prev,
                        meta_title: e.target.value,
                      }))
                    }
                    placeholder={`${basicInfo.title || "Program"} | InternAcademy`}
                  />
                </div>

                <div>
                  <Label htmlFor="new-meta-desc">Meta Description</Label>
                  <Textarea
                    id="new-meta-desc"
                    rows={3}
                    value={basicInfo.meta_description}
                    onChange={(e) =>
                      setBasicInfo((prev) => ({
                        ...prev,
                        meta_description: e.target.value,
                      }))
                    }
                    placeholder={
                      basicInfo.subtitle ||
                      "Auto-generated from title & subtitle if left blank."
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sticky Action Bar */}
      <div className="sticky bottom-4 z-20 mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-5 py-3.5 shadow-lg backdrop-blur">
        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={() => {
            if (step === 2) setStep(1);
            else router.push("/admin/programs");
          }}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          {step === 2 ? "Back to Step 1" : "Cancel"}
        </Button>

        {step === 1 ? (
          <Button
            type="button"
            disabled={!step1Valid}
            onClick={() => setStep(2)}
          >
            Continue to Syllabus &amp; Publish
            <ArrowRight className="ml-1.5 size-4" />
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={loading || !syllabusCheck.valid || !step1Valid}
              onClick={() => handleSubmit(false)}
            >
              {loading ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : null}
              Save as Draft
            </Button>
            <Button
              type="button"
              disabled={loading || !syllabusCheck.valid || !step1Valid}
              onClick={() => handleSubmit(true)}
            >
              {loading ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Check className="mr-1.5 size-4" />
              )}
              Create &amp; Publish
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
