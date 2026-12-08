import { COUNTRY_CODES } from "../constants/enquiry";

export interface NormalizedPhoneResult {
  ok: true;
  countryCode: string;
  national: string;
  e164: string;
}

export interface InvalidPhoneResult {
  ok: false;
  error: string;
}

export type PhoneValidationResult = NormalizedPhoneResult | InvalidPhoneResult;

const ALLOWED_COUNTRY_CODES = new Set<string>(COUNTRY_CODES.map((c) => c.code));

/**
 * Normalise and validate a phone / WhatsApp number against country rules.
 * - For India (+91): accepts 10-digit mobile numbers starting with 6-9
 *   (optionally tolerates leading 0 or 91 prefix before normalisation).
 * - For other allowed country codes: validates E.164 total digit length (8..15).
 */
export function normalizePhone(
  countryCodeRaw: string,
  phoneRaw: string
): PhoneValidationResult {
  const countryCode = String(countryCodeRaw || "").trim();
  if (!ALLOWED_COUNTRY_CODES.has(countryCode) || !/^\+\d{1,4}$/.test(countryCode)) {
    return { ok: false, error: "Unsupported or invalid country code." };
  }

  let digits = String(phoneRaw || "").replace(/\D/g, "");
  if (!digits) {
    return { ok: false, error: "Phone number is required." };
  }

  if (countryCode === "+91") {
    if (digits.length === 12 && digits.startsWith("91")) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        ok: false,
        error: "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
      };
    }
    return {
      ok: true,
      countryCode: "+91",
      national: digits,
      e164: `+91${digits}`,
    };
  }

  const ccDigits = countryCode.slice(1);
  if (digits.length > ccDigits.length + 6 && digits.startsWith(ccDigits)) {
    digits = digits.slice(ccDigits.length);
  }
  digits = digits.replace(/^0+/, "");

  if (digits.length < 6 || digits.length > 14) {
    return { ok: false, error: "Enter a valid phone number (6 to 14 digits)." };
  }

  const totalDigits = ccDigits.length + digits.length;
  if (totalDigits < 8 || totalDigits > 15) {
    return { ok: false, error: "Phone number length must conform to E.164 (8-15 digits)." };
  }

  return {
    ok: true,
    countryCode,
    national: digits,
    e164: `+${ccDigits}${digits}`,
  };
}
