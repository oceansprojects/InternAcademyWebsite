export interface NormalizedSyllabus {
  viewUrl: string;
  downloadUrl: string;
}

export interface SyllabusValidationResult {
  valid: boolean;
  normalized: NormalizedSyllabus | null;
  error?: string;
}

const MAX_SYLLABUS_URL_LENGTH = 2048;

function isBlockedPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "::1" ||
    h === "0.0.0.0"
  ) {
    return true;
  }

  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return true;
    }
  }

  return false;
}

function extractGoogleId(url: URL): string | null {
  const pathMatch = url.pathname.match(/\/(?:file|document)\/d\/([A-Za-z0-9_-]{10,120})(?:\/|$)/);
  if (pathMatch) return pathMatch[1];

  const idParam = url.searchParams.get("id");
  if (idParam && /^[A-Za-z0-9_-]{10,120}$/.test(idParam)) {
    return idParam;
  }
  return null;
}

/**
 * Validate a syllabus URL submitted by admins or stored on programs.
 * Allows empty values (meaning no syllabus), Google Drive / Docs links, and direct HTTPS .pdf URLs.
 * Note: Placeholder values like "#" are rejected/normalized to null.
 */
export function validateSyllabusUrl(
  raw: string | null | undefined
): SyllabusValidationResult {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed || trimmed === "#") {
    return { valid: true, normalized: null };
  }

  if (trimmed.length > MAX_SYLLABUS_URL_LENGTH) {
    return {
      valid: false,
      normalized: null,
      error: `Syllabus URL must be at most ${MAX_SYLLABUS_URL_LENGTH} characters.`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalized: null, error: "Invalid syllabus URL." };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      normalized: null,
      error: "Syllabus URL must use HTTPS.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      normalized: null,
      error: "Syllabus URL must not contain credentials.",
    };
  }

  if (isBlockedPrivateHost(parsed.hostname)) {
    return {
      valid: false,
      normalized: null,
      error: "Private or local hosts are not allowed for syllabus URLs.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === "drive.google.com") {
    const fileId = extractGoogleId(parsed);
    if (!fileId) {
      return {
        valid: false,
        normalized: null,
        error: "Google Drive link must include a valid file ID (/file/d/<id> or ?id=<id>).",
      };
    }
    return {
      valid: true,
      normalized: {
        viewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
      },
    };
  }

  if (host === "docs.google.com") {
    const docId = extractGoogleId(parsed);
    if (!docId) {
      return {
        valid: false,
        normalized: null,
        error: "Google Docs link must include a valid document ID (/document/d/<id>).",
      };
    }
    return {
      valid: true,
      normalized: {
        viewUrl: `https://docs.google.com/document/d/${docId}/preview`,
        downloadUrl: `https://docs.google.com/document/d/${docId}/export?format=pdf`,
      },
    };
  }

  if (parsed.pathname.toLowerCase().endsWith(".pdf")) {
    return {
      valid: true,
      normalized: {
        viewUrl: parsed.toString(),
        downloadUrl: parsed.toString(),
      },
    };
  }

  return {
    valid: false,
    normalized: null,
    error: "Syllabus URL must be a Google Drive/Docs link or a direct HTTPS .pdf URL.",
  };
}

/**
 * Read-time normalizer: converts "#" or invalid/untrusted URLs to null.
 */
export function normalizeSyllabusUrl(
  raw: string | null | undefined
): NormalizedSyllabus | null {
  const res = validateSyllabusUrl(raw);
  return res.valid ? res.normalized : null;
}
