"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Eye,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Loader2,
  X,
  FileText,
  ChevronDown,
  Save,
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
  getProgramById,
  getPrograms,
  updateProgram,
} from "@/services/program.api";
import {
  fetchProgramEnquiryDomains,
  saveProgramEnquiryDomains,
  testSyllabusUrlApi,
} from "@/services/program-domain.api";
import { validateSyllabusUrl } from "@/lib/syllabus";
import {
  MAPPABLE_DOMAIN_OPTIONS,
  type MappableInterestDomain,
} from "@/constants/enquiry";

import type { Program } from "@/types/program";

type Props = {
  program: Program;
  focusSection?: string;
};

export default function BasicInformationEditor({ program, focusSection }: Props) {
  const [form, setForm] = useState({
    slug: "",
    title: "",
    subtitle: "",
    category: "",
    duration_weeks: 0,
    batch_mode: "offline",
    schedule: "",
    location: "",

    base_price: 0,
    discounted_price: 0,

    syllabus_url: "",
    demo_video_url: "",
    demo_video_duration_mins: 0,
    demo_video_description: "",

    card_image_url: "",
    show_price: null as boolean | null,

    meta_title: "",
    meta_description: "",

    is_published: false,
    is_popular: false,

    cohort_start: "",
  });

  const [categories, setCategories] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [domainKeys, setDomainKeys] = useState<MappableInterestDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [detectedLocalSyllabus, setDetectedLocalSyllabus] = useState<string | null>(
    null
  );
  const [detectedFolderImage, setDetectedFolderImage] = useState<string | null>(
    null
  );
  const [resolvedCardImageUrl, setResolvedCardImageUrl] = useState<string | null>(
    null
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [slugCheck, setSlugCheck] = useState<SlugCheckState>({
    checking: false,
    available: true,
    validFormat: true,
  });
  const [seoOpen, setSeoOpen] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState("");

  const [testingLink, setTestingLink] = useState(false);
  const [testResult, setTestResult] = useState<{
    reachable: boolean;
    message: string;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const rawSyllabusCheck = validateSyllabusUrl(form.syllabus_url);
  const syllabusCheck =
    form.syllabus_url.trim() === "#"
      ? {
          valid: false,
          normalized: null,
          error: "Placeholder '#' is not allowed. Leave blank or paste a valid URL.",
        }
      : rawSyllabusCheck;
  const isDriveLink = Boolean(
    syllabusCheck.normalized?.viewUrl.includes("drive.google.com") ||
      syllabusCheck.normalized?.viewUrl.includes("docs.google.com")
  );

  const computedSyllabusSource: "url" | "local" | "none" =
    syllabusCheck.valid && syllabusCheck.normalized
      ? "url"
      : detectedLocalSyllabus
      ? "local"
      : "none";

  const currentSnapshot = useMemo(
    () => JSON.stringify({ form, domainKeys }),
    [form, domainKeys]
  );
  const isDirty = !loading && savedSnapshot !== "" && currentSnapshot !== savedSnapshot;

  const isZeroPrice =
    Number(form.base_price) <= 0 || Number(form.discounted_price) <= 0;

  const clientErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!form.title.trim() || form.title.trim().length < 2) {
      errs.title = "Program title must be at least 2 characters.";
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) {
      errs.slug = "Slug can only contain lowercase letters, numbers, and hyphens.";
    } else if (slugCheck.available === false) {
      errs.slug = "This slug is already in use by another program or alias.";
    }
    if (!Number.isFinite(Number(form.duration_weeks)) || Number(form.duration_weeks) < 1) {
      errs.duration_weeks = "Duration must be at least 1 week.";
    }
    if (Number(form.discounted_price) > Number(form.base_price)) {
      errs.discounted_price = "Discounted price cannot exceed base price.";
    }
    return errs;
  }, [form, slugCheck.available]);

  const mergedErrors = useMemo(
    () => ({ ...fieldErrors, ...clientErrors }),
    [fieldErrors, clientErrors]
  );
  const canSave =
    !saving && syllabusCheck.valid && Object.keys(clientErrors).length === 0 && !slugCheck.checking;

  async function loadProgram() {
    try {
      const [data, listRes, savedDomains] = await Promise.all([
        getProgramById(program.id),
        getPrograms(),
        fetchProgramEnquiryDomains(program.id).catch(() => [] as MappableInterestDomain[]),
      ]);

      const rawSyllabus = data.syllabus_url === "#" ? "" : data.syllabus_url || "";

      const loadedForm = {
        slug: data.slug || "",
        title: data.title || "",
        subtitle: data.subtitle || "",
        category: data.category || "",
        duration_weeks: data.duration_weeks || 4,
        batch_mode: (data.batch_mode || "offline").toLowerCase(),
        schedule: data.schedule || "",
        location: data.location || "",

        base_price: data.base_price ?? 0,
        discounted_price: data.discounted_price ?? 0,

        syllabus_url: rawSyllabus,
        demo_video_url: data.demo_video_url || "",
        demo_video_duration_mins: data.demo_video_duration_mins || 0,
        demo_video_description: data.demo_video_description || "",

        card_image_url: data.card_image_url || "",
        show_price:
          typeof data.show_price === "boolean" ? data.show_price : null,

        meta_title: data.meta_title || "",
        meta_description: data.meta_description || "",

        is_published: Boolean(data.is_published),
        is_popular: Boolean(data.is_popular),

        cohort_start: data.cohort_start
          ? new Date(data.cohort_start).toISOString().slice(0, 16)
          : "",
      };

      setForm(loadedForm);
      setDetectedLocalSyllabus(data.detected_local_syllabus ?? null);
      setDetectedFolderImage(data.detected_folder_image ?? null);
      setResolvedCardImageUrl(data.resolved_card_image?.url ?? null);

      const listData = Array.isArray(listRes.data) ? listRes.data : [];
      const uniqueCats = Array.from(
        new Set<string>(
          listData
            .map((p: { category?: string | null }) => p.category)
            .filter((c: unknown): c is string => typeof c === "string" && c.trim().length > 0)
        )
      ).sort();
      const uniqueLocs = Array.from(
        new Set<string>(
          listData
            .map((p: { location?: string | null }) => p.location)
            .filter((l: unknown): l is string => typeof l === "string" && l.trim().length > 0)
        )
      ).sort();

      setCategories(uniqueCats);
      setLocations(uniqueLocs);
      setDomainKeys(savedDomains);
      setSavedSnapshot(
        JSON.stringify({ form: loadedForm, domainKeys: savedDomains })
      );
    } catch (error) {
      console.error(error);
      toast.error("Failed to load program settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (loading) return;
    const slug = form.slug.trim().toLowerCase();
    if (!slug) {
      setSlugCheck({ checking: false, available: false, validFormat: false });
      return;
    }

    const timer = setTimeout(async () => {
      setSlugCheck((prev) => ({ ...prev, checking: true }));
      const res = await checkProgramSlugApi(slug, program.id, form.title);
      setSlugCheck({
        checking: false,
        available: res.available,
        validFormat: res.validFormat,
      });
      setDetectedLocalSyllabus(res.detected_local_syllabus ?? null);
    }, 300);

    return () => clearTimeout(timer);
  }, [form.slug, form.title, program.id, loading]);

  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  async function handleSave() {
    setFieldErrors({});
    if (!syllabusCheck.valid) {
      toast.error(syllabusCheck.error || "Please fix the invalid Syllabus URL before saving.");
      return;
    }
    if (Object.keys(clientErrors).length > 0) {
      toast.error("Please resolve the highlighted validation errors before saving.");
      return;
    }

    try {
      setSaving(true);

      const response = await updateProgram(program.id, {
        ...form,
        slug: form.slug.trim().toLowerCase(),
        title: form.title.trim(),
        syllabus_url: form.syllabus_url.trim(),
        syllabus_source: computedSyllabusSource,
      });

      if (!response.success) {
        if (response.errors) {
          const mapped: Record<string, string> = {};
          for (const [key, messages] of Object.entries(response.errors)) {
            if (messages && messages.length > 0) mapped[key] = messages[0];
          }
          setFieldErrors(mapped);
        }
        toast.error(response.message);
        return;
      }

      if (response.data && "detected_local_syllabus" in response.data) {
        setDetectedLocalSyllabus(response.data.detected_local_syllabus ?? null);
      }
      if (response.data && "detected_folder_image" in response.data) {
        setDetectedFolderImage(response.data.detected_folder_image ?? null);
        setResolvedCardImageUrl(response.data.resolved_card_image?.url ?? null);
      }

      const domainRes = await saveProgramEnquiryDomains(program.id, domainKeys);
      if (!domainRes.success) {
        toast.error(domainRes.message || "Program saved, but enquiry domain mapping failed.");
        return;
      }

      setSavedSnapshot(currentSnapshot);
      toast.success("Program details and enquiry domains saved!");
    } catch (error) {
      console.error(error);
      toast.error("An error occurred while saving.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (loading) return;
    if (focusSection === "seo") {
      setSeoOpen(true);
      requestAnimationFrame(() => {
        document
          .getElementById("program-section-seo")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else if (focusSection === "publishing") {
      requestAnimationFrame(() => {
        document
          .getElementById("program-section-publishing")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, [focusSection, loading]);

  async function handleTestLink() {
    if (!syllabusCheck.valid || !syllabusCheck.normalized) {
      toast.error(syllabusCheck.error || "Enter a valid syllabus URL first.");
      return;
    }
    setTestingLink(true);
    setTestResult(null);
    try {
      const res = await testSyllabusUrlApi(form.syllabus_url.trim());
      if (!res.success || !res.data) {
        setTestResult({
          reachable: false,
          message: res.message || "Unable to verify link.",
        });
        return;
      }
      const reachable = res.data.status >= 200 && res.data.status < 400;
      const typeLabel = res.data.contentType ? ` (${res.data.contentType.split(";")[0]})` : "";
      const sizeLabel =
        res.data.size !== null
          ? `, ${res.data.size >= 1024 ? `${Math.round(res.data.size / 1024)} KB` : `${res.data.size} B`}`
          : "";
      const note = reachable
        ? "Link responded cleanly. For Google Drive files, verify sharing is set to 'Anyone with the link'."
        : `Remote server responded with HTTP ${res.data.status}.`;
      setTestResult({
        reachable,
        message: `HTTP ${res.data.status}${typeLabel}${sizeLabel} — ${note}`,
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

  function toggleDomainKey(key: MappableInterestDomain) {
    setDomainKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function updateField(key: string, value: string | number | boolean | null) {
    if (key === "syllabus_url") {
      setTestResult(null);
    }
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  useEffect(() => {
    loadProgram();
  }, [program.id]);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading program settings...</p>;
  }

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Program Settings</h2>
          <p className="text-sm text-gray-500">
            Configure essentials, syllabus PDF resolution, enquiry routing, and publishing status.
          </p>
        </div>

        <Button onClick={handleSave} disabled={!canSave}>
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      {/* SECTION 1: Essentials & Delivery */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-lg font-semibold mb-5 text-gray-900">
          Essentials &amp; Delivery
        </h3>

        <ProgramForm
          form={form}
          setForm={setForm}
          categories={categories}
          locations={locations}
          errors={mergedErrors}
          slugCheck={slugCheck}
        />
      </div>

      {/* SECTION 2: Syllabus & Media */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-lg font-semibold mb-5 text-gray-900">
          Syllabus &amp; Media
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="syllabus-url-input" className="text-sm font-semibold text-gray-800">
                Syllabus PDF URL
              </Label>

              <div className="flex flex-wrap items-center gap-2">
                {!syllabusCheck.valid ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 border border-red-200">
                    <AlertTriangle className="size-3.5" />
                    Invalid URL
                  </span>
                ) : computedSyllabusSource === "url" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" />
                    Using URL
                  </span>
                ) : detectedLocalSyllabus ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                    <FileText className="size-3.5" />
                    Auto-detected: {detectedLocalSyllabus}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 border border-slate-200">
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
                id="syllabus-url-input"
                value={form.syllabus_url}
                onChange={(e) => updateField("syllabus_url", e.target.value)}
                placeholder="https://drive.google.com/file/d/<id>/view or https://.../syllabus.pdf"
                aria-invalid={!syllabusCheck.valid}
                className="flex-1 min-w-[260px]"
              />
              {syllabusCheck.valid && syllabusCheck.normalized && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPreviewOpen(true)}
                  >
                    <Eye className="size-4 mr-1.5" />
                    Preview
                  </Button>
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
                </>
              )}
              {form.syllabus_url.trim().length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    updateField("syllabus_url", "");
                    setPreviewOpen(false);
                  }}
                >
                  <Trash2 className="size-4 mr-1.5 text-red-600" />
                  Remove
                </Button>
              )}
            </div>

            {!syllabusCheck.valid && (
              <p className="text-xs font-medium text-red-600 flex items-center gap-1.5">
                <AlertTriangle className="size-3.5 shrink-0" />
                {syllabusCheck.error}
              </p>
            )}

            {syllabusCheck.valid && syllabusCheck.normalized && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
                <div>
                  <span className="font-semibold text-slate-700">View URL:</span>{" "}
                  <span className="break-all">{syllabusCheck.normalized.viewUrl}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Download URL:</span>{" "}
                  <span className="break-all">{syllabusCheck.normalized.downloadUrl}</span>
                </div>
              </div>
            )}

            {testResult && (
              <p
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  testResult.reachable ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {testResult.reachable ? (
                  <CheckCircle2 className="size-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="size-3.5 shrink-0" />
                )}
                {testResult.message}
              </p>
            )}

            <p className="text-xs text-slate-500">
              Paste a direct <code>.pdf</code> link or Google Drive link. Leave empty to auto-use a PDF from the syllabus folder if one matches.
            </p>
          </div>

          <div>
            <Label htmlFor="demo-video-url">Demo Video URL</Label>
            <Input
              id="demo-video-url"
              value={form.demo_video_url}
              onChange={(e) => updateField("demo_video_url", e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
            />
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="card-image-url">Card Image URL</Label>
              {detectedFolderImage ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                  Using folder image: {detectedFolderImage}
                </span>
              ) : form.card_image_url ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                  Using custom URL
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 border border-slate-200">
                  Gradient fallback
                </span>
              )}
            </div>
            <Input
              id="card-image-url"
              value={form.card_image_url}
              onChange={(e) => updateField("card_image_url", e.target.value)}
              placeholder="/images/courses/... or https://..."
            />
            {(resolvedCardImageUrl || form.card_image_url) && (
              <img
                src={
                  detectedFolderImage && resolvedCardImageUrl
                    ? resolvedCardImageUrl
                    : form.card_image_url || resolvedCardImageUrl || ""
                }
                alt="Card Preview"
                className="mt-3 h-28 rounded-lg border object-contain bg-slate-50"
              />
            )}
          </div>

          <div>
            <Label htmlFor="demo-video-mins">Demo Video Duration (minutes)</Label>
            <Input
              id="demo-video-mins"
              type="number"
              min={0}
              value={form.demo_video_duration_mins}
              onChange={(e) =>
                updateField("demo_video_duration_mins", Number(e.target.value))
              }
              placeholder="4"
            />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="demo-video-desc">Demo Video Description</Label>
            <Textarea
              id="demo-video-desc"
              value={form.demo_video_description}
              onChange={(e) =>
                updateField("demo_video_description", e.target.value)
              }
              placeholder="Watch the cohort induction preview..."
              rows={3}
            />
          </div>
        </div>
      </div>

      {/* SECTION 3: Advanced & SEO (collapsible) */}
      <div id="program-section-seo" className="bg-white rounded-xl border scroll-mt-6">
        <button
          type="button"
          onClick={() => setSeoOpen((o) => !o)}
          aria-expanded={seoOpen}
          className="flex w-full items-center justify-between px-6 py-4 text-left"
        >
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              Advanced &amp; SEO
            </h3>
            <p className="text-xs text-gray-500">
              Optional search metadata (auto-suggested from title &amp; subtitle if left empty).
            </p>
          </div>
          <ChevronDown
            className={`size-5 text-gray-500 transition-transform ${
              seoOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {seoOpen && (
          <div className="border-t border-gray-100 p-6 space-y-5">
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setForm((prev) => ({
                    ...prev,
                    meta_title:
                      prev.meta_title || `${prev.title || "Program"} | InternAcademy`,
                    meta_description:
                      prev.meta_description ||
                      prev.subtitle ||
                      `Learn ${prev.title || "industry skills"} with practical projects and mentorship at InternAcademy.`,
                  }));
                }}
              >
                Auto-fill SEO from Title
              </Button>
            </div>
            <div>
              <Label htmlFor="price-visibility-select" className="mb-1.5 block text-sm font-semibold text-gray-800">
                Price visibility
              </Label>
              <select
                id="price-visibility-select"
                value={
                  form.show_price === true
                    ? "true"
                    : form.show_price === false
                    ? "false"
                    : "null"
                }
                onChange={(e) => {
                  const v = e.target.value;
                  updateField(
                    "show_price",
                    v === "true" ? true : v === "false" ? false : null
                  );
                }}
                className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900"
              >
                <option value="null">Follow site setting (default)</option>
                <option value="true">Always show</option>
                <option value="false">Always hide</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Overrides the global &ldquo;Show course prices publicly&rdquo; setting for this course only.
              </p>
            </div>
            <div>
              <Label htmlFor="meta-title-input">Meta Title</Label>
              <Input
                id="meta-title-input"
                value={form.meta_title}
                onChange={(e) => updateField("meta_title", e.target.value)}
                placeholder="Full-Stack Development Mastery | InternAcademy"
              />
            </div>

            <div>
              <Label htmlFor="meta-desc-input">Meta Description</Label>
              <Textarea
                id="meta-desc-input"
                value={form.meta_description}
                onChange={(e) => updateField("meta_description", e.target.value)}
                placeholder="Master full-stack development with our comprehensive program..."
                rows={3}
              />
            </div>
          </div>
        )}
      </div>

      {/* SECTION 4: Enquiry Domains */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-lg font-semibold mb-1.5 text-gray-900">Enquiry Domains</h3>
        <p className="text-xs text-slate-500 mb-4">
          Select which student interest domains on <code>/enquiry</code> prioritize and recommend this program.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MAPPABLE_DOMAIN_OPTIONS.map((opt) => {
            const checked = domainKeys.includes(opt.value);
            return (
              <label
                key={opt.value}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm cursor-pointer transition-colors ${
                  checked
                    ? "border-blue-600 bg-blue-50 text-blue-900 font-medium"
                    : "border-slate-200 hover:bg-slate-50 text-slate-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDomainKey(opt.value)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* SECTION 5: Publishing */}
      <div id="program-section-publishing" className="bg-white rounded-xl border p-6 space-y-5 scroll-mt-6">
        <h3 className="text-lg font-semibold text-gray-900">Publishing</h3>

        {isZeroPrice && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-semibold">Price is ₹0, set a fee before publishing</p>
              <p className="text-xs text-amber-800 mt-0.5">
                Update Base Price and Discounted Price above before making this course visible to students.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="is_published"
              checked={form.is_published}
              onChange={(e) => updateField("is_published", e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <Label htmlFor="is_published" className="cursor-pointer font-medium">
              Published (Visible on site)
            </Label>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="is_popular"
              checked={form.is_popular}
              onChange={(e) => updateField("is_popular", e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <Label htmlFor="is_popular" className="cursor-pointer font-medium">
              Popular Badge
            </Label>
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="cohort-start">Cohort Start</Label>
            <Input
              id="cohort-start"
              type="datetime-local"
              value={form.cohort_start}
              onChange={(e) => updateField("cohort_start", e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Sticky Bottom Save Bar */}
      <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-5 py-3 shadow-lg backdrop-blur">
        <div className="flex items-center gap-3 text-xs">
          {isDirty ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Unsaved changes
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              All changes saved
            </span>
          )}
          <span className="hidden sm:inline text-slate-300">|</span>
          <span className="hidden sm:inline text-slate-500">
            Status: <strong>{form.is_published ? "Published" : "Draft"}</strong>
          </span>
        </div>

        <Button onClick={handleSave} disabled={!canSave}>
          {saving ? (
            <Loader2 className="size-4 mr-1.5 animate-spin" />
          ) : (
            <Save className="size-4 mr-1.5" />
          )}
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      {/* Syllabus Preview Dialog */}
      {previewOpen && syllabusCheck.normalized && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Syllabus Preview"
        >
          <div className="bg-white rounded-xl border shadow-xl max-w-4xl w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b">
              <div className="text-sm font-semibold text-slate-900">
                Syllabus Preview
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={syllabusCheck.normalized.viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
                >
                  Open in new tab
                  <ExternalLink className="size-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Close preview"
                  className="p-1 rounded-md hover:bg-slate-100 text-slate-500"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-50">
              {isDriveLink ? (
                <iframe
                  src={syllabusCheck.normalized.viewUrl}
                  title="Google Drive Syllabus Preview"
                  className="w-full h-[65vh] rounded-lg border bg-white"
                  sandbox="allow-scripts allow-same-origin allow-popups"
                />
              ) : (
                <div className="space-y-3">
                  <iframe
                    src={syllabusCheck.normalized.viewUrl}
                    title="PDF Syllabus Preview"
                    className="w-full h-[55vh] rounded-lg border bg-white"
                  />
                  <p className="text-xs text-slate-600">
                    If the remote server blocks inline framing (<code>X-Frame-Options</code>), use{" "}
                    <a
                      href={syllabusCheck.normalized.viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 underline font-medium"
                    >
                      Open in new tab
                    </a>
                    .
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
