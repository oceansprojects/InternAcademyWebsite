import type { EnquirySubmitInput } from "../validators/enquiry.validator";
import type {
  CityLookupItem,
  CollegeLookupItem,
  PublicEnquiryCourse,
} from "./enquiry.service";

export interface EnquiryTokenResponse {
  success: boolean;
  data?: {
    token: string;
    expiresAt: string;
    minFillMs: number;
  };
  message?: string;
}

export interface EnquirySubmitResponse {
  success: boolean;
  message: string;
  code?: string;
  errors?: Array<{ field: string; message: string }>;
  data?: { id: string };
}

export async function fetchEnquiryToken(
  signal?: AbortSignal
): Promise<EnquiryTokenResponse> {
  const res = await fetch("/api/enquiry/token", {
    method: "GET",
    cache: "no-store",
    signal,
  });
  return res.json();
}

export async function fetchEnquiryCourses(
  signal?: AbortSignal
): Promise<PublicEnquiryCourse[]> {
  const res = await fetch("/api/enquiry/courses", {
    method: "GET",
    signal,
  });
  if (!res.ok) {
    throw new Error("Failed to load courses.");
  }
  const json = await res.json();
  return json.data || [];
}

export async function searchCollegesApi(
  query: string,
  limit = 15,
  signal?: AbortSignal
): Promise<CollegeLookupItem[]> {
  const qs = new URLSearchParams({ q: query, limit: String(limit) });
  const res = await fetch(`/api/enquiry/colleges?${qs.toString()}`, {
    method: "GET",
    signal,
  });
  if (!res.ok) {
    throw new Error("Failed to search colleges.");
  }
  const json = await res.json();
  return json.data || [];
}

export async function searchCitiesApi(
  query: string,
  limit = 15,
  signal?: AbortSignal
): Promise<CityLookupItem[]> {
  const qs = new URLSearchParams({ q: query, limit: String(limit) });
  const res = await fetch(`/api/enquiry/cities?${qs.toString()}`, {
    method: "GET",
    signal,
  });
  if (!res.ok) {
    throw new Error("Failed to search cities.");
  }
  const json = await res.json();
  return json.data || [];
}

export async function submitEnquiryApi(
  payload: EnquirySubmitInput
): Promise<{ status: number; body: EnquirySubmitResponse }> {
  const res = await fetch("/api/enquiry", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const body = (await res.json()) as EnquirySubmitResponse;
  return { status: res.status, body };
}
