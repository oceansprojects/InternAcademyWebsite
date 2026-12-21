import fs from "node:fs";
import path from "node:path";
import { normalizeSyllabusUrl, type NormalizedSyllabus } from "@/lib/syllabus";

/**
 * Single configurable folder for local syllabus PDFs.
 * Override with `SYLLABUS_DIR` environment variable if needed.
 */
export const SYLLABUS_DIR = process.env.SYLLABUS_DIR?.trim() || "public/syllabus";

const DIRECTORY_CACHE_TTL_MS = 5_000;

export interface LocalSyllabusMatch {
  viewUrl: string;
  downloadUrl: string;
  fileName: string;
}

export interface ResolvedSyllabus extends NormalizedSyllabus {
  source: "url" | "local";
  fileName?: string;
}

export interface SyllabusCandidateProgram {
  id?: string;
  slug: string;
  title?: string | null;
  syllabus_url?: string | null;
  aliases?: string[] | null;
}

interface PdfDirectoryEntry {
  fileName: string;
  variants: Set<string>;
}

let cachedListing: {
  dirPath: string;
  fetchedAtMs: number;
  entries: PdfDirectoryEntry[];
} | null = null;

let hasLoggedScanWarning = false;

export function clearSyllabusDirectoryCache(): void {
  cachedListing = null;
}

function getDefaultSyllabusDirectoryPath(): string {
  return path.join(process.cwd(), "public", "syllabus");
}

export function resolveSyllabusDirectoryPath(): string {
  const customDir = process.env.SYLLABUS_DIR?.trim();
  if (!customDir) {
    return getDefaultSyllabusDirectoryPath();
  }
  return path.isAbsolute(customDir)
    ? customDir
    : path.join(/*turbopackIgnore: true*/ process.cwd(), customDir);
}

/**
 * Build normalized comparison variants for course/PDF names.
 * Replaces `&` with `and`, ignores `.pdf`, case, spaces, dashes, underscores, and punctuation,
 * and includes a secondary variant with standalone `&`/`and` words stripped so e.g.
 * `Data_Science_&_Machine_Learning.pdf` matches both title and `data-science-machine-learning` slug.
 */
export function buildNormalizedSyllabusVariants(raw: string): string[] {
  const base = String(raw || "")
    .replace(/\.pdf$/i, "")
    .toLowerCase()
    .trim();
  if (!base) return [];

  const withAnd = base.replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "");
  const withoutAnd = base
    .replace(/&/g, " ")
    .replace(/\band\b/g, " ")
    .replace(/[^a-z0-9]+/g, "");

  return Array.from(new Set([withAnd, withoutAnd].filter(Boolean)));
}

function readSyllabusPdfEntries(): PdfDirectoryEntry[] {
  const dirPath = resolveSyllabusDirectoryPath();
  const now = Date.now();

  if (
    cachedListing &&
    cachedListing.dirPath === dirPath &&
    now - cachedListing.fetchedAtMs < DIRECTORY_CACHE_TTL_MS
  ) {
    return cachedListing.entries;
  }

  let entries: PdfDirectoryEntry[] = [];
  try {
    const dirents = fs.readdirSync(/*turbopackIgnore: true*/ dirPath, {
      withFileTypes: true,
    });
    entries = dirents
      .filter((d) => d.isFile() && path.extname(d.name).toLowerCase() === ".pdf")
      .map((d) => ({
        fileName: d.name,
        variants: new Set(buildNormalizedSyllabusVariants(d.name)),
      }))
      .sort((a, b) => a.fileName.localeCompare(b.fileName));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT" && !hasLoggedScanWarning) {
      hasLoggedScanWarning = true;
      console.warn(
        "[syllabus-files] Unable to scan SYLLABUS_DIR cleanly; falling back to URL-only syllabi:",
        error instanceof Error ? error.message : "unknown_error"
      );
    }
    entries = [];
  }

  cachedListing = {
    dirPath,
    fetchedAtMs: now,
    entries,
  };

  return entries;
}

/**
 * Find the exact matching `.pdf` filename in `SYLLABUS_DIR` for a program,
 * matching normalized slug, title, and alias slugs. Never accepts untrusted paths.
 */
export function findLocalSyllabusFile(
  program: Pick<SyllabusCandidateProgram, "slug" | "title" | "aliases">
): string | null {
  const candidates = [
    program.slug,
    program.title ?? "",
    ...(Array.isArray(program.aliases) ? program.aliases : []),
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  if (candidates.length === 0) return null;

  const pdfEntries = readSyllabusPdfEntries();
  if (pdfEntries.length === 0) return null;

  for (const candidate of candidates) {
    const candidateVariants = buildNormalizedSyllabusVariants(candidate);
    for (const entry of pdfEntries) {
      if (candidateVariants.some((cv) => entry.variants.has(cv))) {
        return entry.fileName;
      }
    }
  }

  return null;
}

/**
 * Resolve a safe verified absolute file path inside `SYLLABUS_DIR` for an already-matched filename.
 */
export function getSafeLocalSyllabusAbsolutePath(fileName: string): string | null {
  if (!fileName || fileName.includes("/") || fileName.includes("\\") || fileName.includes("..")) {
    return null;
  }
  const dirPath = resolveSyllabusDirectoryPath();
  const absPath = path.join(/*turbopackIgnore: true*/ dirPath, fileName);
  if (!absPath.startsWith(dirPath + path.sep)) {
    return null;
  }
  try {
    if (!fs.statSync(/*turbopackIgnore: true*/ absPath).isFile()) {
      return null;
    }
    return absPath;
  } catch {
    return null;
  }
}

export function findLocalSyllabus(
  program: Pick<SyllabusCandidateProgram, "slug" | "title" | "aliases">
): LocalSyllabusMatch | null {
  const matchedFile = findLocalSyllabusFile(program);
  if (!matchedFile) return null;

  const encodedSlug = encodeURIComponent(program.slug);
  return {
    viewUrl: `/api/syllabus/${encodedSlug}?inline=1`,
    downloadUrl: `/api/syllabus/${encodedSlug}?download=1`,
    fileName: matchedFile,
  };
}

/**
 * Unified server resolution priority:
 * 1) Valid external `programs.syllabus_url` (Google Drive/Docs or HTTPS .pdf)
 * 2) Local folder match in `SYLLABUS_DIR`
 * 3) `null` (hide syllabus button cleanly)
 */
export function resolveSyllabusForProgram(
  program: SyllabusCandidateProgram
): ResolvedSyllabus | null {
  const explicitUrl = normalizeSyllabusUrl(program.syllabus_url);
  if (explicitUrl) {
    return {
      ...explicitUrl,
      source: "url",
    };
  }

  const localMatch = findLocalSyllabus(program);
  if (localMatch) {
    return {
      viewUrl: localMatch.viewUrl,
      downloadUrl: localMatch.downloadUrl,
      source: "local",
      fileName: localMatch.fileName,
    };
  }

  return null;
}

/**
 * Admin helper returning `slug -> auto-detected PDF filename | null`.
 */
export function getDetectedSyllabusMap(
  programs: ReadonlyArray<Pick<SyllabusCandidateProgram, "slug" | "title" | "aliases">>
): Record<string, string | null> {
  const result: Record<string, string | null> = {};
  for (const p of programs) {
    result[p.slug] = findLocalSyllabusFile(p);
  }
  return result;
}
