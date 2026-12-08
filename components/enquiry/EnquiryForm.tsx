"use client";

import * as React from "react";
import { AlertCircle, Lock } from "lucide-react";
import { toast } from "sonner";
import {
  ACADEMIC_YEAR_OPTIONS,
  EDUCATION_TYPE_OPTIONS,
  ENQUIRY_PRIVACY_CONTACT_EMAIL,
  ENQUIRY_TYPE_OPTIONS,
  INTEREST_DOMAIN_OPTIONS,
  type AcademicYear,
  type EducationType,
  type EnquiryType,
  type InterestDomain,
} from "@/constants/enquiry";
import {
  buildEnquirySubmissionPayload,
  computeRemainingMinFillDelayMs,
  createInitialEnquiryFormState,
  ENQUIRY_FIELD_DOM_IDS,
  isEnquiryTokenExpiringSoon,
  selectCity,
  selectCollege,
  selectEducationType,
  selectInterestDomain,
  setPhoneField,
  toggleWhatsappSameAsPhone,
  validateEnquiryForm,
  validateSingleEnquiryField,
  type CitySelection,
  type EnquiryFieldKey,
  type EnquiryFormErrors,
  type EnquiryFormState,
  type EnquiryTokenSession,
} from "@/lib/enquiry/form-logic";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { TextField } from "./TextField";
import { PhoneField } from "./PhoneField";
import { ChoiceGroup } from "./ChoiceGroup";
import { ConditionalField } from "./ConditionalField";
import { SearchCombobox } from "./SearchCombobox";
import { SubmitButton } from "./SubmitButton";
import { SuccessPanel } from "./SuccessPanel";

interface CollegeOption {
  id: string;
  name: string;
  city: string;
}

export interface EnquiryFormProps {
  onEnquiryTypeChange?: (value: EnquiryType | "") => void;
  onInterestDomainChange?: (value: InterestDomain | "") => void;
}

const selectClasses = (hasError: boolean) =>
  cn(
    "h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3.5 pr-8 text-base text-slate-900 transition-colors outline-none truncate md:text-sm",
    "hover:border-slate-300 focus-visible:bg-white focus-visible:border-[#004aad] focus-visible:ring-2 focus-visible:ring-[#004aad]/15",
    hasError && "border-destructive bg-white focus-visible:border-destructive focus-visible:ring-destructive/15"
  );

function getFocusableFormControls(formEl: HTMLFormElement): HTMLElement[] {
  const candidates = Array.from(
    formEl.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]):not([tabindex="-1"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly]), button[role="combobox"]:not([disabled]), button[type="submit"]:not([disabled])'
    )
  );
  return candidates.filter((el) => {
    if (el.closest('[aria-hidden="true"]')) return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden" && el.getClientRects().length > 0;
  });
}

function scrollActiveFieldIntoView(formEl: HTMLFormElement | null): void {
  if (!formEl || typeof window === "undefined") return;
  const active = document.activeElement as HTMLElement | null;
  if (!active || !formEl.contains(active)) return;
  const tag = active.tagName;
  if (
    tag !== "INPUT" &&
    tag !== "SELECT" &&
    tag !== "TEXTAREA" &&
    active.getAttribute("role") !== "combobox"
  ) {
    return;
  }

  const measureTarget =
    (active.classList.contains("sr-only") ? active.closest("label") : null) ||
    active.closest<HTMLElement>('[data-combobox-panel="true"]') ||
    active.closest<HTMLElement>(".space-y-1\\.5") ||
    active;

  const rect = measureTarget.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) return;

  const vv = window.visualViewport;
  const viewportTop = vv ? vv.offsetTop : 0;
  const viewportHeight = vv ? vv.height : window.innerHeight;
  const minTop = viewportTop + 88;
  const maxBottom = viewportTop + viewportHeight - 84;

  let delta = 0;
  if (rect.top < minTop) {
    delta = rect.top - (minTop + 12);
  } else if (rect.bottom > maxBottom) {
    const preferredTop = Math.max(
      minTop + 12,
      Math.min(minTop + 56, maxBottom - rect.height)
    );
    delta = rect.top - preferredTop;
  }

  if (Math.abs(delta) > 8) {
    window.scrollBy({ top: delta, behavior: "smooth" });
  }
}

function focusFieldByKey(key: EnquiryFieldKey | null): void {
  if (!key || typeof document === "undefined") return;
  const domId = ENQUIRY_FIELD_DOM_IDS[key];
  const el = document.getElementById(domId);
  if (!el) return;
  if (key === "enquiryType") {
    const firstRadio = el.querySelector<HTMLInputElement>("input[type='radio']");
    firstRadio?.focus();
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  el.focus();
  el.scrollIntoView({ behavior: "smooth", block: "center" });
}

export function EnquiryForm({
  onEnquiryTypeChange,
  onInterestDomainChange,
}: EnquiryFormProps) {
  const [form, setForm] = React.useState<EnquiryFormState>(() =>
    createInitialEnquiryFormState()
  );
  const formRef = React.useRef<EnquiryFormState>(form);
  formRef.current = form;
  const [touched, setTouched] = React.useState<
    Partial<Record<EnquiryFieldKey, boolean>>
  >({});
  const [errors, setErrors] = React.useState<EnquiryFormErrors>({});
  const [submitBanner, setSubmitBanner] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submittedRecord, setSubmittedRecord] = React.useState<{
    id: string;
    fullName: string;
  } | null>(null);

  const htmlFormRef = React.useRef<HTMLFormElement | null>(null);
  const scrollTimerRef = React.useRef<number | null>(null);
  const tokenRef = React.useRef<EnquiryTokenSession | null>(null);

  const scheduleScrollIntoView = React.useCallback((delayMs = 110) => {
    if (typeof window === "undefined") return;
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      scrollTimerRef.current = null;
      scrollActiveFieldIntoView(htmlFormRef.current);
    }, delayMs);
  }, []);

  React.useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const handleViewportResize = () => {
      scheduleScrollIntoView(90);
    };
    vv.addEventListener("resize", handleViewportResize);
    return () => {
      vv.removeEventListener("resize", handleViewportResize);
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, [scheduleScrollIntoView]);

  const handleFormKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLFormElement>) => {
      if (e.key !== "Enter") return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === "TEXTAREA" || tag === "BUTTON") return;
      if (tag !== "INPUT" && tag !== "SELECT") return;
      if (target.getAttribute("type") === "submit") return;
      if (target.closest('[data-combobox-panel="true"]')) return;

      const formEl = htmlFormRef.current;
      if (!formEl) return;
      e.preventDefault();

      const focusables = getFocusableFormControls(formEl);
      const idx = focusables.indexOf(target);
      if (idx >= 0 && idx + 1 < focusables.length) {
        const nextControl = focusables[idx + 1];
        nextControl.focus();
        scheduleScrollIntoView(80);
      }
    },
    [scheduleScrollIntoView]
  );

  const fetchTokenSession =
    React.useCallback(async (): Promise<EnquiryTokenSession | null> => {
      try {
        const res = await fetch("/api/enquiry/token", {
          method: "GET",
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json?.success || !json?.data?.token) {
          return null;
        }
        const session: EnquiryTokenSession = {
          token: String(json.data.token),
          issuedAtMs: Date.now(),
          expiresAtMs: new Date(json.data.expiresAt).getTime(),
          minFillMs: Number(json.data.minFillMs || 3_000),
        };
        tokenRef.current = session;
        return session;
      } catch {
        return null;
      }
    }, []);

  React.useEffect(() => {
    void fetchTokenSession();

    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const utmSource = sp.get("utm_source");
      const utmMedium = sp.get("utm_medium");
      const utmCampaign = sp.get("utm_campaign");
      if (utmSource || utmMedium || utmCampaign) {
        setForm((prev) => ({
          ...prev,
          utmSource: utmSource ? utmSource.slice(0, 120) : null,
          utmMedium: utmMedium ? utmMedium.slice(0, 120) : null,
          utmCampaign: utmCampaign ? utmCampaign.slice(0, 120) : null,
        }));
      }
    }
  }, [fetchTokenSession]);

  const fetchColleges = React.useCallback(
    async (q: string, signal: AbortSignal): Promise<CollegeOption[]> => {
      const res = await fetch(
        `/api/enquiry/colleges?q=${encodeURIComponent(q)}&limit=15`,
        { signal }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Could not load colleges.");
      }
      return Array.isArray(json.data) ? json.data : [];
    },
    []
  );

  const fetchCities = React.useCallback(
    async (q: string, signal: AbortSignal): Promise<CitySelection[]> => {
      const res = await fetch(
        `/api/enquiry/cities?q=${encodeURIComponent(q)}&limit=15`,
        { signal }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Could not load cities.");
      }
      return Array.isArray(json.data) ? json.data : [];
    },
    []
  );

  const updateAndRevalidate = (
    updater: (prev: EnquiryFormState) => EnquiryFormState,
    revalidateKeys: EnquiryFieldKey[] = []
  ) => {
    const next = updater(formRef.current);
    formRef.current = next;
    setForm(next);
    if (revalidateKeys.length > 0) {
      setErrors((prevErrors) => {
        const nextErrors = { ...prevErrors };
        for (const key of revalidateKeys) {
          if (touched[key] || prevErrors[key]) {
            const msg = validateSingleEnquiryField(next, key);
            if (msg) nextErrors[key] = msg;
            else delete nextErrors[key];
          }
        }
        return nextErrors;
      });
    }
  };

  const handleFieldBlur = (
    fieldKey: EnquiryFieldKey,
    snapshotState: EnquiryFormState = formRef.current
  ) => {
    setTouched((prev) => ({ ...prev, [fieldKey]: true }));
    const errMsg = validateSingleEnquiryField(snapshotState, fieldKey);
    setErrors((prev) => {
      const next = { ...prev };
      if (errMsg) next[fieldKey] = errMsg;
      else delete next[fieldKey];
      return next;
    });
  };

  const postEnquiryPayload = async (
    payload: Record<string, unknown>
  ): Promise<{ ok: boolean; status: number; json: any }> => {
    const res = await fetch("/api/enquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json };
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitBanner(null);

    const validation = validateEnquiryForm(form, tokenRef.current?.token);
    if (!validation.ok) {
      const allTouched: Partial<Record<EnquiryFieldKey, boolean>> = {};
      for (const k of Object.keys(validation.errors) as EnquiryFieldKey[]) {
        allTouched[k] = true;
      }
      setTouched((prev) => ({ ...prev, ...allTouched }));
      setErrors(validation.errors);
      setSubmitBanner("Please check the highlighted fields before submitting.");
      focusFieldByKey(validation.firstErrorKey);
      return;
    }

    setSubmitting(true);

    try {
      let activeSession = tokenRef.current;
      let freshlyMinted = false;
      if (!activeSession || isEnquiryTokenExpiringSoon(activeSession)) {
        activeSession = await fetchTokenSession();
        freshlyMinted = true;
      }

      if (!activeSession) {
        const msg =
          "Could not start a secure submission session. Please check your connection and try again.";
        setSubmitBanner(msg);
        toast.error(msg);
        return;
      }

      if (freshlyMinted) {
        const waitMs = computeRemainingMinFillDelayMs(activeSession);
        await new Promise((r) => window.setTimeout(r, waitMs));
      }

      const payload = buildEnquirySubmissionPayload(form, activeSession.token);
      let response = await postEnquiryPayload(payload);

      // Step 4.0 requirement: if fast autofill triggers SUBMITTED_TOO_FAST, keep form state
      // and the same unburned token, wait the remaining minimum fill window, and retry ONCE automatically.
      if (
        !response.ok &&
        response.json?.code === "SUBMITTED_TOO_FAST"
      ) {
        const delayMs = computeRemainingMinFillDelayMs(activeSession);
        await new Promise((r) => window.setTimeout(r, delayMs));
        response = await postEnquiryPayload(payload);
      }

      if (response.ok && response.json?.success) {
        const createdId = String(response.json?.data?.id || "SUBMITTED");
        setSubmittedRecord({ id: createdId, fullName: form.fullName.trim() });
        toast.success("Enquiry submitted successfully!");
        tokenRef.current = null;
        return;
      }

      const errCode = response.json?.code;
      if (
        errCode === "TOKEN_EXPIRED" ||
        errCode === "TOKEN_ALREADY_USED" ||
        errCode === "INVALID_TOKEN"
      ) {
        await fetchTokenSession();
        const msg =
          "Your form session expired or was already used. A fresh session is ready — please submit again.";
        setSubmitBanner(msg);
        toast.error(msg);
        return;
      }

      if (errCode === "VALIDATION_ERROR" && response.json?.errors) {
        const serverErrors = response.json.errors as Record<string, string[]>;
        const mapped: EnquiryFormErrors = {};
        let firstKey: EnquiryFieldKey | null = null;
        for (const [field, messages] of Object.entries(serverErrors)) {
          if (messages?.[0]) {
            const key = field as EnquiryFieldKey;
            mapped[key] = messages[0];
            if (!firstKey) firstKey = key;
          }
        }
        setErrors(mapped);
        setSubmitBanner("Please review the highlighted fields and try again.");
        focusFieldByKey(firstKey);
        return;
      }

      if (response.status === 429) {
        const msg =
          response.json?.message ||
          "Too many submissions right now. Please wait a bit before trying again.";
        setSubmitBanner(msg);
        toast.error(msg);
        return;
      }

      const fallbackMsg =
        response.status >= 500
          ? "We could not submit your enquiry right now due to a server issue. Please try again shortly."
          : response.json?.message || "Unable to submit your enquiry. Please try again.";
      setSubmitBanner(fallbackMsg);
      toast.error(fallbackMsg);
    } catch {
      const netMsg =
        "Network error while submitting your enquiry. Please check your internet connection and try again.";
      setSubmitBanner(netMsg);
      toast.error(netMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedRecord(null);
    setForm((prev) =>
      createInitialEnquiryFormState({
        utmSource: prev.utmSource,
        utmMedium: prev.utmMedium,
        utmCampaign: prev.utmCampaign,
      })
    );
    setTouched({});
    setErrors({});
    setSubmitBanner(null);
    void fetchTokenSession();
  };

  if (submittedRecord) {
    return (
      <SuccessPanel
        enquiryId={submittedRecord.id}
        fullName={submittedRecord.fullName}
        onReset={handleReset}
      />
    );
  }

  return (
    <form
      ref={htmlFormRef}
      onSubmit={handleSubmit}
      onFocusCapture={() => scheduleScrollIntoView(120)}
      onKeyDown={handleFormKeyDown}
      noValidate
      className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-8 space-y-7 pb-10 sm:pb-8"
    >
      {/* Hidden anti-spam honeypot field */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="enquiry-honeypot">Leave this field empty</label>
        <input
          id="enquiry-honeypot"
          type="text"
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
          value={form.honeypot}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, honeypot: e.target.value }))
          }
        />
      </div>

      <div className="space-y-1 border-b border-slate-100 pb-4">
        <h2 className="font-heading text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Enquiry Form
        </h2>
        <p className="text-sm text-slate-600">
          Takes under a minute — fields marked with <span className="text-destructive">*</span> are required.
        </p>
      </div>

      {/* Step 1: Contact Info */}
      <fieldset className="space-y-4">
        <legend className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-slate-900">
          <span className="flex size-6 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#004aad] border border-[#DBEAFE]">
            1
          </span>
          <span>Contact Info</span>
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id={ENQUIRY_FIELD_DOM_IDS.fullName}
            name="fullName"
            label="Full Name"
            required
            autoComplete="name"
            enterKeyHint="next"
            placeholder="Enter your full name"
            maxLength={80}
            value={form.fullName}
            onChange={(v) =>
              updateAndRevalidate((p) => ({ ...p, fullName: v }), ["fullName"])
            }
            onBlur={() => handleFieldBlur("fullName")}
            error={errors.fullName}
          />

          <TextField
            id={ENQUIRY_FIELD_DOM_IDS.email}
            name="email"
            type="email"
            inputMode="email"
            enterKeyHint="next"
            autoComplete="email"
            label="Email Address"
            required
            placeholder="you@example.com"
            maxLength={254}
            value={form.email}
            onChange={(v) =>
              updateAndRevalidate((p) => ({ ...p, email: v }), ["email"])
            }
            onBlur={() => handleFieldBlur("email")}
            error={errors.email}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-end">
          <PhoneField
            idPrefix="enquiry-phone"
            label="Phone Number"
            required
            autoComplete="tel-national"
            enterKeyHint="next"
            countryCode={form.phoneCountryCode}
            number={form.phoneNumber}
            onCountryCodeChange={(cc) =>
              updateAndRevalidate(
                (p) => setPhoneField(p, { countryCode: cc }),
                ["phoneNumber", "whatsappNumber"]
              )
            }
            onNumberChange={(num) =>
              updateAndRevalidate(
                (p) => setPhoneField(p, { number: num }),
                ["phoneNumber", "whatsappNumber"]
              )
            }
            onBlur={() => handleFieldBlur("phoneNumber")}
            error={errors.phoneNumber}
          />

          <PhoneField
            idPrefix="enquiry-whatsapp"
            label="WhatsApp Number"
            required
            autoComplete="off"
            enterKeyHint="next"
            countryCode={form.whatsappCountryCode}
            number={form.whatsappNumber}
            readOnly={form.whatsappSameAsPhone}
            onCountryCodeChange={(cc) =>
              updateAndRevalidate(
                (p) => ({ ...p, whatsappCountryCode: cc }),
                ["whatsappNumber"]
              )
            }
            onNumberChange={(num) =>
              updateAndRevalidate(
                (p) => ({ ...p, whatsappNumber: num }),
                ["whatsappNumber"]
              )
            }
            onBlur={() => handleFieldBlur("whatsappNumber")}
            error={errors.whatsappNumber}
            headerAction={
              <label
                htmlFor={ENQUIRY_FIELD_DOM_IDS.whatsappSameAsPhone}
                className="inline-flex min-h-7 cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 select-none"
              >
                <input
                  id={ENQUIRY_FIELD_DOM_IDS.whatsappSameAsPhone}
                  type="checkbox"
                  checked={form.whatsappSameAsPhone}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    updateAndRevalidate(
                      (p) => toggleWhatsappSameAsPhone(p, checked),
                      ["whatsappNumber"]
                    );
                  }}
                  className="size-4 rounded border-slate-300 accent-[#004aad]"
                />
                <span>Same as phone</span>
              </label>
            }
          />
        </div>
      </fieldset>

      {/* Step 2: Goals & Interest */}
      <fieldset className="space-y-4 border-t border-slate-100 pt-6">
        <legend className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-slate-900">
          <span className="flex size-6 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#004aad] border border-[#DBEAFE]">
            2
          </span>
          <span>Goals &amp; Interest</span>
        </legend>
        <ChoiceGroup
          id={ENQUIRY_FIELD_DOM_IDS.enquiryType}
          name="enquiryType"
          label="What are you looking for?"
          required
          options={ENQUIRY_TYPE_OPTIONS}
          value={form.enquiryType}
          onChange={(val) => {
            onEnquiryTypeChange?.(val);
            updateAndRevalidate(
              (p) => ({ ...p, enquiryType: val }),
              ["enquiryType"]
            );
          }}
          onBlur={() => handleFieldBlur("enquiryType")}
          error={errors.enquiryType}
        />

        <div className="space-y-1.5">
          <Label
            htmlFor={ENQUIRY_FIELD_DOM_IDS.interestDomain}
            className="text-sm font-medium text-foreground"
          >
            <span>Field / Technology Interest</span>
            <span className="text-destructive" aria-hidden="true">
              *
            </span>
          </Label>
          <select
            id={ENQUIRY_FIELD_DOM_IDS.interestDomain}
            value={form.interestDomain}
            onChange={(e) => {
              const val = e.target.value as InterestDomain | "";
              onInterestDomainChange?.(val);
              updateAndRevalidate(
                (p) => selectInterestDomain(p, val),
                ["interestDomain", "otherInterest"]
              );
            }}
            onBlur={() => handleFieldBlur("interestDomain")}
            aria-invalid={Boolean(errors.interestDomain)}
            aria-describedby={
              errors.interestDomain ? "enquiry-interest-error" : undefined
            }
            className={selectClasses(Boolean(errors.interestDomain))}
          >
            <option value="">Select field or technology</option>
            {INTEREST_DOMAIN_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {errors.interestDomain && (
            <p
              id="enquiry-interest-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.interestDomain}
            </p>
          )}

          <ConditionalField visible={form.interestDomain === "other"}>
            <TextField
              id={ENQUIRY_FIELD_DOM_IDS.otherInterest}
              name="otherInterest"
              label="Specify Field or Technology"
              required
              enterKeyHint="next"
              maxLength={100}
              placeholder="e.g., Cybersecurity, Cloud DevOps, Embedded Systems"
              value={form.otherInterest}
              onChange={(v) =>
                updateAndRevalidate(
                  (p) => ({ ...p, otherInterest: v }),
                  ["otherInterest"]
                )
              }
              onBlur={() => handleFieldBlur("otherInterest")}
              error={errors.otherInterest}
            />
          </ConditionalField>
        </div>
      </fieldset>

      {/* Step 3: Academic Details */}
      <fieldset className="space-y-4 border-t border-slate-100 pt-6">
        <legend className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-slate-900">
          <span className="flex size-6 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#004aad] border border-[#DBEAFE]">
            3
          </span>
          <span>Academic Details</span>
        </legend>
        <div className="space-y-2">
          <SearchCombobox<CollegeOption>
            id={ENQUIRY_FIELD_DOM_IDS.collegeId}
            label="College / Institution"
            required
            placeholder="Search by college name or city..."
            searchPlaceholder="Search colleges (min 2 chars)..."
            selectedLabel={form.collegeLabel}
            noResultsText="No matching colleges found. Choose 'Other College' below."
            fetcher={fetchColleges}
            getOptionValue={(c) => c.id}
            getOptionTitle={(c) => `${c.name}, ${c.city}`}
            isSelected={(c) =>
              form.collegeMode === "listed" && form.collegeId === c.id
            }
            onSelectItem={(c) => {
              const nextState = selectCollege(formRef.current, {
                kind: "listed",
                id: c.id,
                label: `${c.name}, ${c.city}`,
              });
              formRef.current = nextState;
              setForm(nextState);
              handleFieldBlur("collegeId", nextState);
              setErrors((pe) => {
                const ne = { ...pe };
                delete ne.otherCollegeName;
                return ne;
              });
            }}
            onBlur={() => handleFieldBlur("collegeId")}
            error={errors.collegeId}
            extraOption={{
              value: "__other_college__",
              label: "Other College (enter manually)",
              subtitle: "Choose this if your institution is not listed",
              selected: form.collegeMode === "other",
              onSelect: () => {
                const nextState = selectCollege(formRef.current, { kind: "other" });
                formRef.current = nextState;
                setForm(nextState);
                setErrors((pe) => {
                  const ne = { ...pe };
                  delete ne.collegeId;
                  return ne;
                });
              },
            }}
          />

          <ConditionalField visible={form.collegeMode === "other"}>
            <TextField
              id={ENQUIRY_FIELD_DOM_IDS.otherCollegeName}
              name="otherCollegeName"
              label="College Name"
              required
              enterKeyHint="next"
              maxLength={200}
              placeholder="Enter your full college or institution name"
              value={form.otherCollegeName}
              onChange={(v) =>
                updateAndRevalidate(
                  (p) => ({ ...p, otherCollegeName: v }),
                  ["otherCollegeName"]
                )
              }
              onBlur={() => handleFieldBlur("otherCollegeName")}
              error={errors.otherCollegeName}
            />
          </ConditionalField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SearchCombobox<CitySelection>
            id={ENQUIRY_FIELD_DOM_IDS.cityId}
            label="City / Town"
            required
            placeholder="Search your city or town..."
            searchPlaceholder="Search city or town (min 2 chars)..."
            helperText="Choose the nearest city or town"
            selectedLabel={form.cityLabel}
            noResultsText="No matching city found. Try a nearby town or district."
            fetcher={fetchCities}
            getOptionValue={(c) => c.id}
            getOptionTitle={(c) => c.name}
            getOptionSubtitle={(c) => c.state}
            isSelected={(c) => form.cityId === c.id}
            onSelectItem={(c) => {
              const nextState = selectCity(formRef.current, c);
              formRef.current = nextState;
              setForm(nextState);
              handleFieldBlur("cityId", nextState);
            }}
            onBlur={() => handleFieldBlur("cityId")}
            error={errors.cityId}
          />

          <TextField
            id="enquiry-state-readonly"
            name="stateName"
            label="State"
            readOnly
            placeholder="Auto-filled from city"
            value={form.stateName}
            onChange={() => {}}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label
              htmlFor={ENQUIRY_FIELD_DOM_IDS.academicYear}
              className="text-sm font-medium text-foreground"
            >
              <span>Academic Year</span>
              <span className="text-destructive" aria-hidden="true">
                *
              </span>
            </Label>
            <select
              id={ENQUIRY_FIELD_DOM_IDS.academicYear}
              value={form.academicYear}
              onChange={(e) => {
                const val = e.target.value as AcademicYear | "";
                updateAndRevalidate(
                  (p) => ({ ...p, academicYear: val }),
                  ["academicYear"]
                );
              }}
              onBlur={() => handleFieldBlur("academicYear")}
              aria-invalid={Boolean(errors.academicYear)}
              aria-describedby={
                errors.academicYear ? "enquiry-year-error" : undefined
              }
              className={selectClasses(Boolean(errors.academicYear))}
            >
              <option value="">Select academic year</option>
              {ACADEMIC_YEAR_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.academicYear && (
              <p
                id="enquiry-year-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.academicYear}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor={ENQUIRY_FIELD_DOM_IDS.educationType}
              className="text-sm font-medium text-foreground"
            >
              <span>Education / Degree</span>
              <span className="text-destructive" aria-hidden="true">
                *
              </span>
            </Label>
            <select
              id={ENQUIRY_FIELD_DOM_IDS.educationType}
              value={form.educationType}
              onChange={(e) => {
                const val = e.target.value as EducationType | "";
                updateAndRevalidate(
                  (p) => selectEducationType(p, val),
                  ["educationType", "otherEducationType"]
                );
              }}
              onBlur={() => handleFieldBlur("educationType")}
              aria-invalid={Boolean(errors.educationType)}
              aria-describedby={
                errors.educationType ? "enquiry-education-error" : undefined
              }
              className={selectClasses(Boolean(errors.educationType))}
            >
              <option value="">Select degree or stream</option>
              {EDUCATION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.educationType && (
              <p
                id="enquiry-education-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.educationType}
              </p>
            )}
          </div>
        </div>

        <ConditionalField visible={form.educationType === "other"}>
          <TextField
            id={ENQUIRY_FIELD_DOM_IDS.otherEducationType}
            name="otherEducationType"
            label="Specify Degree or Qualification"
            required
            enterKeyHint="next"
            maxLength={100}
            placeholder="e.g., B.Voc, PG Diploma, Integrated M.Sc."
            value={form.otherEducationType}
            onChange={(v) =>
              updateAndRevalidate(
                (p) => ({ ...p, otherEducationType: v }),
                ["otherEducationType"]
              )
            }
            onBlur={() => handleFieldBlur("otherEducationType")}
            error={errors.otherEducationType}
          />
        </ConditionalField>
      </fieldset>

      {/* Inline error live region */}
      {submitBanner && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{submitBanner}</span>
        </div>
      )}

      {/* Consent + Submit + Privacy statement */}
      <div className="space-y-4 border-t border-slate-100 pt-6">
        <div className="space-y-1.5">
          <label
            htmlFor={ENQUIRY_FIELD_DOM_IDS.consent}
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed transition-colors",
              errors.consent
                ? "border-destructive bg-destructive/5"
                : "border-slate-200 bg-[#F8FAFC] hover:border-slate-300"
            )}
          >
            <input
              id={ENQUIRY_FIELD_DOM_IDS.consent}
              type="checkbox"
              checked={form.consent}
              onChange={(e) => {
                const checked = e.target.checked;
                updateAndRevalidate(
                  (p) => ({ ...p, consent: checked }),
                  ["consent"]
                );
              }}
              aria-invalid={Boolean(errors.consent)}
              aria-describedby={
                errors.consent ? "enquiry-consent-error" : undefined
              }
              className="mt-0.5 size-4 shrink-0 rounded border-slate-300 accent-[#004aad]"
            />
            <span className="text-slate-700">
              I agree to allow InternAcademy to store these details and contact me by phone, WhatsApp, or email regarding training programs and internship opportunities.
            </span>
          </label>
          {errors.consent && (
            <p
              id="enquiry-consent-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.consent}
            </p>
          )}
        </div>

        <SubmitButton loading={submitting} />

        <p className="flex flex-wrap items-center justify-center gap-1.5 text-center text-xs leading-relaxed text-slate-500">
          <Lock className="size-3.5 shrink-0 text-[#004aad]" aria-hidden="true" />
          <span>
            We keep your details only as long as needed for admissions and student support. Contact{" "}
            <a
              href={`mailto:${ENQUIRY_PRIVACY_CONTACT_EMAIL}`}
              className="font-medium text-slate-700 underline underline-offset-2 hover:text-[#004aad]"
            >
              {ENQUIRY_PRIVACY_CONTACT_EMAIL}
            </a>{" "}
            with any privacy questions.
          </span>
        </p>
      </div>
    </form>
  );
}
