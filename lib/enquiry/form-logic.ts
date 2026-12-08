import {
  DEFAULT_COUNTRY_CODE,
  type AcademicYear,
  type EducationType,
  type EnquiryType,
  type InterestDomain,
} from "../../constants/enquiry";
import {
  enquirySubmissionSchema,
  type EnquirySubmitInput,
} from "../../validators/enquiry.validator";

export type EnquiryFieldKey =
  | "fullName"
  | "email"
  | "phoneCountryCode"
  | "phoneNumber"
  | "whatsappSameAsPhone"
  | "whatsappCountryCode"
  | "whatsappNumber"
  | "enquiryType"
  | "interestDomain"
  | "otherInterest"
  | "collegeId"
  | "otherCollegeName"
  | "cityId"
  | "academicYear"
  | "educationType"
  | "otherEducationType"
  | "consent";

export type CollegeMode = "listed" | "other" | null;

export interface UtmContext {
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
}

export interface CitySelection {
  id: string;
  name: string;
  state: string;
  stateCode: string;
}

export interface EnquiryFormState {
  fullName: string;
  email: string;
  phoneCountryCode: string;
  phoneNumber: string;
  whatsappSameAsPhone: boolean;
  whatsappCountryCode: string;
  whatsappNumber: string;
  enquiryType: EnquiryType | "";
  interestDomain: InterestDomain | "";
  otherInterest: string;
  collegeMode: CollegeMode;
  collegeId: string | null;
  collegeLabel: string;
  otherCollegeName: string;
  cityId: string | null;
  cityLabel: string;
  stateName: string;
  academicYear: AcademicYear | "";
  educationType: EducationType | "";
  otherEducationType: string;
  consent: boolean;
  honeypot: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

export type EnquiryFormErrors = Partial<Record<EnquiryFieldKey, string>>;

export interface EnquiryTokenSession {
  token: string;
  issuedAtMs: number;
  expiresAtMs: number;
  minFillMs: number;
}

export const ENQUIRY_FIELD_DOM_IDS: Record<EnquiryFieldKey, string> = {
  fullName: "enquiry-full-name",
  email: "enquiry-email",
  phoneCountryCode: "enquiry-phone-cc",
  phoneNumber: "enquiry-phone-number",
  whatsappSameAsPhone: "enquiry-whatsapp-same",
  whatsappCountryCode: "enquiry-whatsapp-cc",
  whatsappNumber: "enquiry-whatsapp-number",
  enquiryType: "enquiry-type-group",
  interestDomain: "enquiry-interest-domain",
  otherInterest: "enquiry-other-interest",
  collegeId: "enquiry-college-trigger",
  otherCollegeName: "enquiry-other-college",
  cityId: "enquiry-city-trigger",
  academicYear: "enquiry-academic-year",
  educationType: "enquiry-education-type",
  otherEducationType: "enquiry-other-education",
  consent: "enquiry-consent",
};

const FIELD_ORDER: EnquiryFieldKey[] = [
  "fullName",
  "email",
  "phoneNumber",
  "whatsappNumber",
  "enquiryType",
  "interestDomain",
  "otherInterest",
  "collegeId",
  "otherCollegeName",
  "cityId",
  "academicYear",
  "educationType",
  "otherEducationType",
  "consent",
];

// Placeholder token only used when running synchronous field-level/client validation
// while /api/enquiry/token is still loading on initial mount.
const CLIENT_VALIDATION_PLACEHOLDER_TOKEN = "client-validation-placeholder-token";

export function createInitialEnquiryFormState(
  utm: UtmContext = {}
): EnquiryFormState {
  return {
    fullName: "",
    email: "",
    phoneCountryCode: DEFAULT_COUNTRY_CODE,
    phoneNumber: "",
    whatsappSameAsPhone: true,
    whatsappCountryCode: DEFAULT_COUNTRY_CODE,
    whatsappNumber: "",
    enquiryType: "",
    interestDomain: "",
    otherInterest: "",
    collegeMode: null,
    collegeId: null,
    collegeLabel: "",
    otherCollegeName: "",
    cityId: null,
    cityLabel: "",
    stateName: "",
    academicYear: "",
    educationType: "",
    otherEducationType: "",
    consent: false,
    honeypot: "",
    utmSource: utm.utmSource ? String(utm.utmSource).slice(0, 120) : null,
    utmMedium: utm.utmMedium ? String(utm.utmMedium).slice(0, 120) : null,
    utmCampaign: utm.utmCampaign ? String(utm.utmCampaign).slice(0, 120) : null,
  };
}

export function setPhoneField(
  state: EnquiryFormState,
  patch: { countryCode?: string; number?: string }
): EnquiryFormState {
  const nextCountryCode = patch.countryCode ?? state.phoneCountryCode;
  const nextNumber = patch.number ?? state.phoneNumber;
  return {
    ...state,
    phoneCountryCode: nextCountryCode,
    phoneNumber: nextNumber,
    whatsappCountryCode: state.whatsappSameAsPhone
      ? nextCountryCode
      : state.whatsappCountryCode,
    whatsappNumber: state.whatsappSameAsPhone
      ? nextNumber
      : state.whatsappNumber,
  };
}

export function toggleWhatsappSameAsPhone(
  state: EnquiryFormState,
  checked: boolean
): EnquiryFormState {
  if (checked) {
    return {
      ...state,
      whatsappSameAsPhone: true,
      whatsappCountryCode: state.phoneCountryCode,
      whatsappNumber: state.phoneNumber,
    };
  }
  return {
    ...state,
    whatsappSameAsPhone: false,
  };
}

export function selectInterestDomain(
  state: EnquiryFormState,
  value: InterestDomain | ""
): EnquiryFormState {
  return {
    ...state,
    interestDomain: value,
    otherInterest: value === "other" ? state.otherInterest : "",
  };
}

export function selectCollege(
  state: EnquiryFormState,
  choice:
    | { kind: "listed"; id: string; label: string }
    | { kind: "other" }
    | { kind: "clear" }
): EnquiryFormState {
  if (choice.kind === "listed") {
    return {
      ...state,
      collegeMode: "listed",
      collegeId: choice.id,
      collegeLabel: choice.label,
      otherCollegeName: "",
    };
  }
  if (choice.kind === "other") {
    return {
      ...state,
      collegeMode: "other",
      collegeId: null,
      collegeLabel: "Other College",
    };
  }
  return {
    ...state,
    collegeMode: null,
    collegeId: null,
    collegeLabel: "",
    otherCollegeName: "",
  };
}

export function selectCity(
  state: EnquiryFormState,
  city: CitySelection | null
): EnquiryFormState {
  if (!city) {
    return {
      ...state,
      cityId: null,
      cityLabel: "",
      stateName: "",
    };
  }
  return {
    ...state,
    cityId: city.id,
    cityLabel: city.name,
    stateName: city.state,
  };
}

export function selectEducationType(
  state: EnquiryFormState,
  value: EducationType | ""
): EnquiryFormState {
  return {
    ...state,
    educationType: value,
    otherEducationType: value === "other" ? state.otherEducationType : "",
  };
}

/**
 * Maps UI state cleanly to the exact strict JSON shape accepted by POST /api/enquiry.
 */
export function buildEnquirySubmissionPayload(
  state: EnquiryFormState,
  formToken: string
): Record<string, unknown> {
  const effectiveWaCountry = state.whatsappSameAsPhone
    ? state.phoneCountryCode
    : state.whatsappCountryCode;
  const effectiveWaNumber = state.whatsappSameAsPhone
    ? state.phoneNumber
    : state.whatsappNumber;

  return {
    fullName: state.fullName,
    email: state.email,
    phoneCountryCode: state.phoneCountryCode,
    phoneNumber: state.phoneNumber,
    whatsappSameAsPhone: state.whatsappSameAsPhone,
    whatsappCountryCode: effectiveWaCountry || state.phoneCountryCode,
    whatsappNumber: effectiveWaNumber || null,
    enquiryType: state.enquiryType || undefined,
    interestDomain: state.interestDomain || undefined,
    otherInterest:
      state.interestDomain === "other" ? state.otherInterest : null,
    collegeId: state.collegeMode === "listed" ? state.collegeId : null,
    otherCollegeName:
      state.collegeMode === "other" ? state.otherCollegeName : null,
    cityId: state.cityId || undefined,
    academicYear: state.academicYear || undefined,
    educationType: state.educationType || undefined,
    otherEducationType:
      state.educationType === "other" ? state.otherEducationType : null,
    consent: state.consent === true ? true : undefined,
    honeypot: state.honeypot,
    formToken,
    utmSource: state.utmSource,
    utmMedium: state.utmMedium,
    utmCampaign: state.utmCampaign,
  };
}

export function validateEnquiryForm(
  state: EnquiryFormState,
  formToken?: string | null
): {
  ok: boolean;
  data?: EnquirySubmitInput;
  errors: EnquiryFormErrors;
  firstErrorKey: EnquiryFieldKey | null;
} {
  const payload = buildEnquirySubmissionPayload(
    state,
    formToken || CLIENT_VALIDATION_PLACEHOLDER_TOKEN
  );
  const parsed = enquirySubmissionSchema.safeParse(payload);
  if (parsed.success) {
    return {
      ok: true,
      data: parsed.data,
      errors: {},
      firstErrorKey: null,
    };
  }

  const errors: EnquiryFormErrors = {};
  for (const issue of parsed.error.issues) {
    const rawKey = String(issue.path[0] || "");
    if (!rawKey) continue;
    if (rawKey === "collegeId" || rawKey === "otherCollegeName") {
      if (state.collegeMode === "other" && !errors.otherCollegeName) {
        errors.otherCollegeName = issue.message;
      } else if (state.collegeMode !== "other" && !errors.collegeId) {
        errors.collegeId = "Please choose your college or select Other College.";
      }
      continue;
    }
    const key = rawKey as EnquiryFieldKey;
    if (!errors[key]) {
      errors[key] = issue.message;
    }
  }

  const firstErrorKey = FIELD_ORDER.find((k) => Boolean(errors[k])) ?? null;
  return { ok: false, errors, firstErrorKey };
}

export function validateSingleEnquiryField(
  state: EnquiryFormState,
  fieldKey: EnquiryFieldKey
): string | undefined {
  const { errors } = validateEnquiryForm(state);
  return errors[fieldKey];
}

export function isEnquiryTokenExpiringSoon(
  session: EnquiryTokenSession | null,
  nowMs = Date.now(),
  bufferMs = 30_000
): boolean {
  if (!session?.token) return true;
  return nowMs >= session.expiresAtMs - bufferMs;
}

export function computeRemainingMinFillDelayMs(
  session: Pick<EnquiryTokenSession, "issuedAtMs" | "minFillMs"> | null,
  nowMs = Date.now()
): number {
  const minFill = session?.minFillMs ?? 3_000;
  if (!session?.issuedAtMs) return minFill + 200;
  const elapsed = Math.max(0, nowMs - session.issuedAtMs);
  return Math.max(350, minFill - elapsed + 200);
}

export const ENQUIRY_NEXT_STEPS: ReadonlyArray<string> = [
  "Review the recommended programs below tailored to your selected track and field of interest.",
  "Keep your phone and WhatsApp reachable so our academic counsellors can share syllabus details and upcoming schedule options.",
  "Visit individual course pages anytime to compare curriculum modules, projects, and fee options.",
];
