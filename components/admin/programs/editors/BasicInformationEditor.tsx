"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, ExternalLink, CheckCircle2, AlertTriangle, Trash2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import ProgramForm from "@/components/admin/programs/ProgramForm";
import {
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
};

export default function BasicInformationEditor({ program }: Props) {
  const [form, setForm] = useState({
    slug: "",
    title: "",
    subtitle: "",
    category: "",
    duration_weeks: 0,
    batch_mode: "",
    schedule: "",
    location: "",

    base_price: 0,
    discounted_price: 0,

    syllabus_url: "",
    demo_video_url: "",
    demo_video_duration_mins: 0,
    demo_video_description: "",

    card_image_url: "",

    meta_title: "",
    meta_description: "",

    is_published: false,
    is_popular: false,

    cohort_start: "",
  });

  const [categories, setCategories] = useState<string[]>([]);
  const [domainKeys, setDomainKeys] = useState<MappableInterestDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [testingLink, setTestingLink] = useState(false);
  const [testResult, setTestResult] = useState<{
    reachable: boolean;
    message: string;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const syllabusCheck = validateSyllabusUrl(form.syllabus_url);
  const isDriveLink = Boolean(
    syllabusCheck.normalized?.viewUrl.includes("drive.google.com") ||
      syllabusCheck.normalized?.viewUrl.includes("docs.google.com")
  );

  async function loadProgram() {
    try {
      const [data, listRes, savedDomains] = await Promise.all([
        getProgramById(program.id),
        getPrograms(),
        fetchProgramEnquiryDomains(program.id).catch(() => [] as MappableInterestDomain[]),
      ]);

      const rawSyllabus = data.syllabus_url === "#" ? "" : data.syllabus_url || "";

      setForm({
        slug: data.slug || "",
        title: data.title || "",
        subtitle: data.subtitle || "",
        category: data.category || "",
        duration_weeks: data.duration_weeks || 0,
        batch_mode: data.batch_mode || "",
        schedule: data.schedule || "",
        location: data.location || "",

        base_price: data.base_price || 0,
        discounted_price: data.discounted_price || 0,

        syllabus_url: rawSyllabus,
        demo_video_url: data.demo_video_url || "",
        demo_video_duration_mins: data.demo_video_duration_mins || 0,
        demo_video_description: data.demo_video_description || "",

        card_image_url: data.card_image_url || "",

        meta_title: data.meta_title || "",
        meta_description: data.meta_description || "",

        is_published: data.is_published || false,
        is_popular: data.is_popular || false,

        cohort_start: data.cohort_start
          ? new Date(data.cohort_start).toISOString().slice(0, 16)
          : "",
      });

      const uniqueCats = Array.from(
        new Set<string>(
          (listRes.data || [])
            .map((p: { category?: string | null }) => p.category)
            .filter((c: unknown): c is string => typeof c === "string" && c.trim().length > 0)
        )
      ).sort();
      setCategories(uniqueCats);
      setDomainKeys(savedDomains);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load program settings.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    const check = validateSyllabusUrl(form.syllabus_url);
    if (!check.valid) {
      toast.error(check.error || "Please fix the invalid Syllabus URL before saving.");
      return;
    }

    try {
      setSaving(true);

      const response = await updateProgram(program.id, {
        ...form,
        syllabus_url: form.syllabus_url.trim(),
      });

      if (!response.success) {
        toast.error(response.message);
        return;
      }

      const domainRes = await saveProgramEnquiryDomains(program.id, domainKeys);
      if (!domainRes.success) {
        toast.error(domainRes.message || "Program saved, but enquiry domain mapping failed.");
        return;
      }

      toast.success("Program details and enquiry domains saved!");
    } catch (error) {
      console.error(error);
      toast.error("An error occurred while saving.");
    } finally {
      setSaving(false);
    }
  }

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

  function updateField(key: string, value: string | number | boolean) {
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
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Basic Information</h2>

        <Button onClick={handleSave} disabled={saving || !syllabusCheck.valid}>
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      {/* SECTION 1: Basic Information */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-xl font-semibold mb-6">Basic Information</h3>

        <ProgramForm form={form} setForm={setForm} categories={categories} />
      </div>

      {/* SECTION 2: Media */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-xl font-semibold mb-6">Media</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2 space-y-2">
            <Label htmlFor="syllabus-url-input">Syllabus URL</Label>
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
              Supports Google Drive/Docs links or direct HTTPS <code>.pdf</code> URLs. Leave blank to hide the syllabus download button on public pages. Google Drive files must be shared as &ldquo;Anyone with the link&rdquo;; large files may show Drive&apos;s download confirmation page.
            </p>
          </div>

          <div>
            <Label>Demo Video URL</Label>
            <Input
              value={form.demo_video_url}
              onChange={(e) => updateField("demo_video_url", e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
            />
          </div>

          <div>
            <Label>Card Image URL</Label>
            <Input
              value={form.card_image_url}
              onChange={(e) => updateField("card_image_url", e.target.value)}
              placeholder="https://..."
            />
            {form.card_image_url && (
              <img
                src={form.card_image_url}
                alt="Card Preview"
                className="mt-3 h-32 rounded-lg border object-contain"
              />
            )}
          </div>

          <div>
            <Label>Demo Video Duration (minutes)</Label>
            <Input
              type="number"
              value={form.demo_video_duration_mins}
              onChange={(e) =>
                updateField("demo_video_duration_mins", Number(e.target.value))
              }
              placeholder="4"
            />
          </div>

          <div className="md:col-span-2">
            <Label>Demo Video Description</Label>
            <Textarea
              value={form.demo_video_description}
              onChange={(e) =>
                updateField("demo_video_description", e.target.value)
              }
              placeholder="Watch the cohort induction preview..."
              rows={4}
            />
          </div>
        </div>
      </div>

      {/* SECTION 3: SEO */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-xl font-semibold mb-6">SEO</h3>

        <div className="space-y-6">
          <div>
            <Label>Meta Title</Label>
            <Input
              value={form.meta_title}
              onChange={(e) => updateField("meta_title", e.target.value)}
              placeholder="Full-Stack Development Mastery | InternAcademy"
            />
          </div>

          <div>
            <Label>Meta Description</Label>
            <Textarea
              value={form.meta_description}
              onChange={(e) => updateField("meta_description", e.target.value)}
              placeholder="Master full-stack development with our comprehensive program..."
              rows={4}
            />
          </div>
        </div>
      </div>

      {/* SECTION 4: Enquiry Domains */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-xl font-semibold mb-2">Enquiry Domains</h3>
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
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-xl font-semibold mb-6">Publishing</h3>

        <div className="grid grid-cols-2 gap-6">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="is_published"
              checked={form.is_published}
              onChange={(e) => updateField("is_published", e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <Label htmlFor="is_published" className="cursor-pointer">
              Published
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
            <Label htmlFor="is_popular" className="cursor-pointer">
              Popular
            </Label>
          </div>

          <div className="col-span-2">
            <Label>Cohort Start</Label>
            <Input
              type="datetime-local"
              value={form.cohort_start}
              onChange={(e) => updateField("cohort_start", e.target.value)}
            />
          </div>
        </div>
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
