import type { MappableInterestDomain } from "../constants/enquiry";

export async function fetchProgramEnquiryDomains(
  programId: string
): Promise<MappableInterestDomain[]> {
  const res = await fetch(`/api/admin/programs/${programId}/enquiry-domains`, {
    method: "GET",
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load enquiry domains");
  }
  return json.data || [];
}

export async function saveProgramEnquiryDomains(
  programId: string,
  domainKeys: MappableInterestDomain[]
): Promise<{ success: boolean; data?: MappableInterestDomain[]; message?: string }> {
  const res = await fetch(`/api/admin/programs/${programId}/enquiry-domains`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ domainKeys }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    return { success: false, message: json.message || "Failed to save enquiry domains" };
  }
  return { success: true, data: json.data };
}

export async function testSyllabusUrlApi(url: string): Promise<{
  success: boolean;
  message?: string;
  data?: {
    reachable: boolean;
    httpStatus: number;
    contentType: string | null;
    note: string;
  };
}> {
  const res = await fetch("/api/admin/programs/test-syllabus", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  return res.json();
}
