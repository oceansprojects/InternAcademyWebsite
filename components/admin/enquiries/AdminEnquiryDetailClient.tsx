"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Phone,
  MessageCircle,
  Mail,
  Save,
  AlertTriangle,
} from "lucide-react";
import {
  ACADEMIC_YEAR_OPTIONS,
  EDUCATION_TYPE_OPTIONS,
  ENQUIRY_STATUS_OPTIONS,
  ENQUIRY_TYPE_OPTIONS,
  INTEREST_DOMAIN_OPTIONS,
  getOptionLabel,
  type EnquiryStatus,
} from "@/constants/enquiry";

interface EnquiryDetail {
  id: string;
  full_name: string;
  email: string;
  phone_e164: string;
  whatsapp_e164: string;
  whatsapp_same_as_phone: boolean;
  enquiry_type: string;
  interest_domain: string;
  other_interest: string | null;
  college_id: string | null;
  college_name: string | null;
  listed_college_city: string | null;
  listed_college_type: string | null;
  other_college_name: string | null;
  city_name: string;
  state_name: string;
  academic_year: string;
  education_type: string;
  other_education_type: string | null;
  recommended_program_title: string | null;
  recommended_program_slug: string | null;
  status: EnquiryStatus;
  admin_notes: string | null;
  consent_given_at: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  submission_count: number;
  last_submitted_at: string;
  created_at: string;
  updated_at: string;
}

export default function AdminEnquiryDetailClient({ id }: { id: string }) {
  const [enquiry, setEnquiry] = useState<EnquiryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [status, setStatus] = useState<EnquiryStatus>("new");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/admin/enquiries/${id}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Enquiry not found");
      }
      setEnquiry(json.data);
      setStatus(json.data.status);
      setAdminNotes(json.data.admin_notes || "");
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/enquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          adminNotes: adminNotes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to update enquiry.");
        return;
      }
      toast.success("Enquiry status & notes updated.");
      loadDetail();
    } catch {
      toast.error("An unexpected error occurred while saving.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 className="size-5 animate-spin text-blue-600" />
        <span>Loading enquiry details...</span>
      </div>
    );
  }

  if (error || !enquiry) {
    return (
      <div className="py-16 text-center space-y-4">
        <AlertTriangle className="size-8 text-amber-600 mx-auto" />
        <p className="text-sm text-slate-600">Enquiry not found or failed to load.</p>
        <Link
          href="/admin/enquiries"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Enquiries</span>
        </Link>
      </div>
    );
  }

  const waDigits = enquiry.whatsapp_e164.replace(/\D/g, "");

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/admin/enquiries"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Enquiries</span>
        </Link>

        <span className="text-xs text-slate-500">
          Created {new Date(enquiry.created_at).toLocaleString("en-IN")}
        </span>
      </div>

      {/* Candidate Header & Quick Contact */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{enquiry.full_name}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {enquiry.city_name}, {enquiry.state_name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`tel:${enquiry.phone_e164}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Phone className="size-3.5" />
            <span>{enquiry.phone_e164}</span>
          </a>

          <a
            href={`https://wa.me/${waDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <MessageCircle className="size-3.5" />
            <span>WhatsApp ({enquiry.whatsapp_e164})</span>
          </a>

          <a
            href={`mailto:${enquiry.email}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Mail className="size-3.5" />
            <span>{enquiry.email}</span>
          </a>
        </div>
      </div>

      {/* Structured Information */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
        <div>
          <div className="text-xs font-semibold text-slate-400 uppercase">Enquiry Type</div>
          <div className="mt-1 font-medium text-slate-900">
            {getOptionLabel(ENQUIRY_TYPE_OPTIONS, enquiry.enquiry_type)}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-slate-400 uppercase">Interest Domain</div>
          <div className="mt-1 font-medium text-slate-900">
            {enquiry.interest_domain === "other" && enquiry.other_interest
              ? `Other: ${enquiry.other_interest}`
              : getOptionLabel(INTEREST_DOMAIN_OPTIONS, enquiry.interest_domain)}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-slate-400 uppercase">College / Institute</div>
          <div className="mt-1 font-medium text-slate-900">
            {enquiry.college_name || "—"}
          </div>
          {enquiry.other_college_name ? (
            <div className="text-xs text-amber-700 mt-0.5">Entered via Other College</div>
          ) : (
            enquiry.listed_college_city && (
              <div className="text-xs text-slate-500 mt-0.5">
                {enquiry.listed_college_city} ({enquiry.listed_college_type})
              </div>
            )
          )}
        </div>

        <div>
          <div className="text-xs font-semibold text-slate-400 uppercase">Academic Background</div>
          <div className="mt-1 font-medium text-slate-900">
            {getOptionLabel(ACADEMIC_YEAR_OPTIONS, enquiry.academic_year)} —{" "}
            {enquiry.education_type === "other" && enquiry.other_education_type
              ? `Other: ${enquiry.other_education_type}`
              : getOptionLabel(EDUCATION_TYPE_OPTIONS, enquiry.education_type)}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-slate-400 uppercase">WhatsApp Preferences</div>
          <div className="mt-1 text-slate-700">
            {enquiry.whatsapp_e164}{" "}
            {enquiry.whatsapp_same_as_phone ? "(Same as phone)" : "(Separate number)"}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-slate-400 uppercase">Submissions & Consent</div>
          <div className="mt-1 text-slate-700">
            Count: {enquiry.submission_count} • Last:{" "}
            {new Date(enquiry.last_submitted_at).toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Consent given: {new Date(enquiry.consent_given_at).toLocaleString("en-IN")}
          </div>
        </div>

        {(enquiry.utm_source || enquiry.utm_medium || enquiry.utm_campaign) && (
          <div className="md:col-span-2">
            <div className="text-xs font-semibold text-slate-400 uppercase">Campaign Attribution</div>
            <div className="mt-1 text-xs text-slate-600">
              source={enquiry.utm_source || "—"} • medium={enquiry.utm_medium || "—"} • campaign=
              {enquiry.utm_campaign || "—"}
            </div>
          </div>
        )}
      </div>

      {/* Admin Triage Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        <h2 className="text-lg font-semibold text-slate-900">Triage & Admin Notes</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="admin-enquiry-status"
              className="block text-xs font-semibold text-slate-600 uppercase mb-1.5"
            >
              Status
            </label>
            <select
              id="admin-enquiry-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as EnquiryStatus)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              {ENQUIRY_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-enquiry-notes"
            className="block text-xs font-semibold text-slate-600 uppercase mb-1.5"
          >
            Internal Notes
          </label>
          <textarea
            id="admin-enquiry-notes"
            rows={4}
            maxLength={2000}
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            placeholder="Record follow-up calls, counselling summary, or next action..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            <span>{saving ? "Saving..." : "Save Update"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
