"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminSettingsPage() {
  const [showCoursePrices, setShowCoursePrices] = useState(false);
  const [savedValue, setSavedValue] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadSettings() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to load site settings.");
      }
      const nextVal = Boolean(json.data?.show_course_prices);
      setShowCoursePrices(nextVal);
      setSavedValue(nextVal);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSettings();
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ show_course_prices: showCoursePrices }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to save settings.");
      }
      const updated = Boolean(json.data?.show_course_prices);
      setShowCoursePrices(updated);
      setSavedValue(updated);
      toast.success(json.message || "Site settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  const isDirty = !loading && showCoursePrices !== savedValue;

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Site Settings</h1>
          <p className="text-sm text-slate-500 mt-1">
            Control platform-wide visibility behaviors across public pages and InternBot.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                Show course prices publicly
              </h2>
              {!loading && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                    showCoursePrices
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {showCoursePrices ? (
                    <>
                      <Eye className="size-3.5" />
                      Visible publicly
                    </>
                  ) : (
                    <>
                      <EyeOff className="size-3.5" />
                      Hidden publicly (Default)
                    </>
                  )}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              When switched <strong>OFF</strong>, course prices and discounts are stripped from public APIs, homepage cards, catalog pages, course details, enquiry discovery cards, and InternBot answers—replaced with a neutral <strong>&ldquo;Enquire for fees&rdquo;</strong> link.
            </p>
            <p className="text-xs text-slate-500">
              Individual courses can still override this setting from <strong>Programs → Program Settings → Advanced</strong> (<em>Follow site setting / Always show / Always hide</em>). Admin pricing views remain unaffected so fees can always be edited.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={showCoursePrices}
            aria-label="Show course prices publicly"
            disabled={loading || saving}
            onClick={() => setShowCoursePrices((v) => !v)}
            className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#004aad]/30 disabled:opacity-50 ${
              showCoursePrices ? "bg-[#004aad]" : "bg-slate-300"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                showCoursePrices ? "translate-x-6" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-4 flex items-start gap-3 text-xs text-blue-900">
          <ShieldCheck className="size-4 shrink-0 text-[#004aad] mt-0.5" />
          <p>
            <strong>Checkout safety:</strong> Even when public prices are hidden, students reaching the enrollment confirmation step right before submission still see the exact server-computed fee, and ₹0 / draft courses route to <strong>Enquire</strong> rather than checkout.
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="text-xs text-slate-500">
            {loading
              ? "Loading current setting..."
              : isDirty
              ? "Unsaved change pending"
              : "Setting is up to date"}
          </span>
          <Button onClick={handleSave} disabled={loading || saving || !isDirty}>
            {saving ? (
              <Loader2 className="size-4 mr-1.5 animate-spin" />
            ) : (
              <Save className="size-4 mr-1.5" />
            )}
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}
