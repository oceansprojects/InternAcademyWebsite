"use client";

import { useState } from "react";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CategoryCombobox from "@/components/admin/programs/CategoryCombobox";

export type SlugCheckState = {
  checking: boolean;
  available: boolean | null;
  validFormat: boolean;
};

type Props = {
  form: any;
  setForm: React.Dispatch<React.SetStateAction<any>>;
  categories: string[];
  locations?: string[];
  errors?: Record<string, string>;
  slugCheck?: SlugCheckState;
  syncDiscountOnBase?: boolean;
  showSecondaryFields?: boolean;
};

const DURATION_PRESETS = [4, 8, 12, 16, 24];
const BATCH_MODES = [
  { value: "offline", label: "Offline" },
  { value: "online", label: "Online" },
  { value: "hybrid", label: "Hybrid" },
] as const;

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

export function generateProgramSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function formatMonthsLabel(weeks: number): string {
  if (!Number.isFinite(weeks) || weeks <= 0) return "";
  if (weeks % 4 === 0) {
    const m = weeks / 4;
    return `≈ ${m} ${m === 1 ? "month" : "months"}`;
  }
  const approx = (weeks / 4.33).toFixed(1);
  return `≈ ${approx} months`;
}

export default function ProgramForm({
  form,
  setForm,
  categories,
  locations = [],
  errors = {},
  slugCheck,
  syncDiscountOnBase = false,
  showSecondaryFields = true,
}: Props) {
  const [discountTouched, setDiscountTouched] = useState(false);

  function updateField(key: string, value: string | number) {
    setForm((prev: any) => ({
      ...prev,
      [key]: value,
    }));
  }

  const basePrice = Number(form.base_price) || 0;
  const discountedPrice = Number(form.discounted_price) || 0;
  const discountPct =
    basePrice > 0 && discountedPrice >= 0 && discountedPrice < basePrice
      ? Math.round(((basePrice - discountedPrice) / basePrice) * 100)
      : 0;
  const priceMismatch = discountedPrice > basePrice;

  const uniqueLocations = Array.from(
    new Set([
      "Online",
      "Pune",
      "Chhatrapati Sambhajinagar",
      ...locations.map((l) => l.trim()).filter(Boolean),
    ])
  );
  const currentLocation = (form.location || "").trim();
  const isCustomLocation =
    currentLocation !== "" && !uniqueLocations.includes(currentLocation);

  const currentSchedule = (form.schedule || "").trim();
  const isCustomSchedule =
    currentSchedule !== "" && !SCHEDULE_PRESETS.includes(currentSchedule);

  function applyLevelPreset(levelLabel: string) {
    const existing = String(form.subtitle || "").trim();
    const cleaned = existing.replace(
      /^(Beginner to Intermediate|Beginner|Intermediate|Advanced)\s*[•\-–—:]?\s*/i,
      ""
    );
    const nextSubtitle = cleaned ? `${levelLabel} • ${cleaned}` : levelLabel;
    updateField("subtitle", nextSubtitle);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Title */}
        <div>
          <Label htmlFor="program-title" className="mb-1.5 block text-sm font-semibold text-gray-800">
            Program Title <span className="text-red-500">*</span>
          </Label>
          <Input
            id="program-title"
            required
            placeholder="e.g., Full Stack Development – React + FastAPI"
            value={form.title ?? ""}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "program-title-error" : undefined}
            className={errors.title ? "border-red-400 focus-visible:ring-red-400" : ""}
            onChange={(e) => {
              const title = e.target.value;
              setForm((prev: any) => ({
                ...prev,
                title,
                slug:
                  prev.slug === "" ||
                  prev.slug === generateProgramSlug(prev.title || "")
                    ? generateProgramSlug(title)
                    : prev.slug,
              }));
            }}
          />
          {errors.title && (
            <p id="program-title-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.title}
            </p>
          )}
        </div>

        {/* Slug */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <Label htmlFor="program-slug" className="text-sm font-semibold text-gray-800">
              URL Slug <span className="text-red-500">*</span>
            </Label>
            {slugCheck && form.slug && (
              <span className="inline-flex items-center gap-1 text-xs font-medium">
                {slugCheck.checking ? (
                  <span className="inline-flex items-center gap-1 text-gray-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Checking...
                  </span>
                ) : !slugCheck.validFormat ? (
                  <span className="inline-flex items-center gap-1 text-red-600">
                    <XCircle className="h-3.5 w-3.5" />
                    Invalid format
                  </span>
                ) : slugCheck.available === true ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Available
                  </span>
                ) : slugCheck.available === false ? (
                  <span className="inline-flex items-center gap-1 text-red-600">
                    <XCircle className="h-3.5 w-3.5" />
                    Already in use
                  </span>
                ) : null}
              </span>
            )}
          </div>
          <Input
            id="program-slug"
            required
            placeholder="e.g., full-stack-development"
            value={form.slug ?? ""}
            aria-invalid={Boolean(errors.slug || slugCheck?.available === false)}
            aria-describedby={errors.slug ? "program-slug-error" : undefined}
            className={
              errors.slug || slugCheck?.available === false
                ? "border-red-400 font-mono text-sm focus-visible:ring-red-400"
                : "font-mono text-sm"
            }
            onChange={(e) =>
              updateField(
                "slug",
                e.target.value
                  .toLowerCase()
                  .replace(/[^a-z0-9-]/g, "-")
                  .replace(/-+/g, "-")
              )
            }
          />
          {errors.slug ? (
            <p id="program-slug-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.slug}
            </p>
          ) : (
            <p className="mt-1 text-xs text-gray-500">
              Public URL: <code className="text-gray-700">/courses/{form.slug || "your-slug"}</code>
            </p>
          )}
        </div>

        {/* Category */}
        <div>
          <Label htmlFor="program-category" className="mb-1.5 block text-sm font-semibold text-gray-800">
            Category
          </Label>
          <CategoryCombobox
            id="program-category"
            value={form.category ?? ""}
            categories={categories}
            onChange={(value) => updateField("category", value)}
          />
          {errors.category && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.category}</p>
          )}
        </div>

        {/* Batch Mode segmented control */}
        <div>
          <Label className="mb-1.5 block text-sm font-semibold text-gray-800">
            Batch Mode <span className="text-red-500">*</span>
          </Label>
          <div
            role="radiogroup"
            aria-label="Batch Mode"
            className="grid grid-cols-3 gap-1.5 rounded-lg border border-gray-200 bg-gray-50 p-1"
          >
            {BATCH_MODES.map((mode) => {
              const selected = (form.batch_mode || "offline").toLowerCase() === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setForm((prev: any) => ({
                      ...prev,
                      batch_mode: mode.value,
                      location:
                        mode.value === "online" && !prev.location
                          ? "Online"
                          : prev.location,
                    }));
                  }}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                    selected
                      ? "bg-white text-blue-700 shadow-sm ring-1 ring-blue-200"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
          {errors.batch_mode && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.batch_mode}</p>
          )}
        </div>

        {/* Duration (Weeks) + Preset chips + ~months */}
        <div className="md:col-span-2">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="program-duration" className="text-sm font-semibold text-gray-800">
              Duration (Weeks) <span className="text-red-500">*</span>
            </Label>
            {Number(form.duration_weeks) > 0 && (
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                {formatMonthsLabel(Number(form.duration_weeks))}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {DURATION_PRESETS.map((weeks) => {
              const active = Number(form.duration_weeks) === weeks;
              return (
                <button
                  key={weeks}
                  type="button"
                  onClick={() => updateField("duration_weeks", weeks)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50/50"
                  }`}
                >
                  {weeks} wks ({weeks % 4 === 0 ? `${weeks / 4} mo` : formatMonthsLabel(weeks).replace("≈ ", "")})
                </button>
              );
            })}
            <div className="flex items-center gap-2">
              <Input
                id="program-duration"
                type="number"
                min={1}
                max={104}
                value={form.duration_weeks ?? ""}
                aria-invalid={Boolean(errors.duration_weeks)}
                className={`w-24 ${errors.duration_weeks ? "border-red-400" : ""}`}
                onChange={(e) => updateField("duration_weeks", Number(e.target.value))}
              />
              <span className="text-xs text-gray-500">weeks custom</span>
            </div>
          </div>
          {errors.duration_weeks && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.duration_weeks}</p>
          )}
        </div>

        {/* Base Price */}
        <div>
          <Label htmlFor="program-base-price" className="mb-1.5 block text-sm font-semibold text-gray-800">
            Base Price (INR)
          </Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-500">
              ₹
            </span>
            <Input
              id="program-base-price"
              type="number"
              min={0}
              step={1}
              value={form.base_price ?? 0}
              aria-invalid={Boolean(errors.base_price)}
              className={`pl-7 ${errors.base_price ? "border-red-400" : ""}`}
              onChange={(e) => {
                const nextBase = Math.max(0, Number(e.target.value) || 0);
                setForm((prev: any) => {
                  const prevBase = Number(prev.base_price) || 0;
                  const prevDiscounted = Number(prev.discounted_price) || 0;
                  const shouldAutoSync =
                    syncDiscountOnBase && !discountTouched && prevDiscounted === prevBase;
                  return {
                    ...prev,
                    base_price: nextBase,
                    discounted_price: shouldAutoSync ? nextBase : prev.discounted_price,
                  };
                });
              }}
            />
          </div>
          {errors.base_price && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.base_price}</p>
          )}
        </div>

        {/* Discounted Price */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <Label htmlFor="program-discounted-price" className="text-sm font-semibold text-gray-800">
              Discounted Price (INR)
            </Label>
            {discountPct > 0 ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                {discountPct}% OFF
              </span>
            ) : basePrice === 0 && discountedPrice === 0 ? (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                ₹0 (Needs fee)
              </span>
            ) : null}
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-500">
              ₹
            </span>
            <Input
              id="program-discounted-price"
              type="number"
              min={0}
              step={1}
              value={form.discounted_price ?? 0}
              aria-invalid={Boolean(errors.discounted_price || priceMismatch)}
              className={`pl-7 ${
                errors.discounted_price || priceMismatch ? "border-red-400" : ""
              }`}
              onChange={(e) => {
                setDiscountTouched(true);
                updateField(
                  "discounted_price",
                  Math.max(0, Number(e.target.value) || 0)
                );
              }}
            />
          </div>
          {errors.discounted_price ? (
            <p className="mt-1 text-xs font-medium text-red-600">
              {errors.discounted_price}
            </p>
          ) : priceMismatch ? (
            <p className="mt-1 text-xs font-medium text-red-600">
              Discounted price cannot exceed base price (₹{basePrice.toLocaleString("en-IN")}).
            </p>
          ) : null}
        </div>
      </div>

      {showSecondaryFields && (
        <div className="grid grid-cols-1 gap-5 border-t border-gray-100 pt-5 md:grid-cols-2">
          {/* Subtitle + Level quick-fill chips */}
          <div className="md:col-span-2">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="program-subtitle" className="text-sm font-semibold text-gray-800">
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
                      String(form.subtitle || "")
                        .toLowerCase()
                        .startsWith(lvl.toLowerCase())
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
              id="program-subtitle"
              placeholder="e.g., Beginner to Intermediate • Build production full-stack applications"
              value={form.subtitle ?? ""}
              onChange={(e) => updateField("subtitle", e.target.value)}
            />
          </div>

          {/* Schedule preset + custom */}
          <div>
            <Label htmlFor="program-schedule-select" className="mb-1.5 block text-sm font-semibold text-gray-800">
              Schedule
            </Label>
            <select
              id="program-schedule-select"
              value={
                SCHEDULE_PRESETS.includes(currentSchedule)
                  ? currentSchedule
                  : currentSchedule
                  ? "__custom__"
                  : ""
              }
              onChange={(e) => {
                const v = e.target.value;
                if (v === "__custom__") {
                  if (SCHEDULE_PRESETS.includes(currentSchedule) || !currentSchedule) {
                    updateField("schedule", "Evening Batch");
                  }
                } else {
                  updateField("schedule", v);
                }
              }}
              className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
                placeholder="Enter custom schedule (e.g., Mon–Fri 7–9 PM)"
                value={form.schedule ?? ""}
                onChange={(e) => updateField("schedule", e.target.value)}
              />
            )}
          </div>

          {/* Location preset + custom */}
          <div>
            <Label htmlFor="program-location-select" className="mb-1.5 block text-sm font-semibold text-gray-800">
              Location
            </Label>
            <select
              id="program-location-select"
              value={
                uniqueLocations.includes(currentLocation)
                  ? currentLocation
                  : currentLocation
                  ? "__custom__"
                  : ""
              }
              onChange={(e) => {
                const v = e.target.value;
                if (v === "__custom__") {
                  if (uniqueLocations.includes(currentLocation) || !currentLocation) {
                    updateField("location", "Mumbai");
                  }
                } else {
                  updateField("location", v);
                }
              }}
              className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
                placeholder="Enter city / center location"
                value={form.location ?? ""}
                onChange={(e) => updateField("location", e.target.value)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}