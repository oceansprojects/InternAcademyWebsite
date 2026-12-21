import fs from "node:fs";
import path from "node:path";

/**
 * Configurable folder for local course cover images.
 * Override with `COURSES_IMAGE_DIR` environment variable if needed.
 */
export const COURSES_IMAGE_DIR =
  process.env.COURSES_IMAGE_DIR?.trim() || "public/images/courses";

const DIRECTORY_CACHE_TTL_MS = 5_000;

const ALLOWED_IMAGE_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".avif",
  ".svg",
  ".gif",
]);

export type CourseImageSource = "folder" | "url" | "fallback";

export interface ResolvedCourseImage {
  url: string | null;
  source: CourseImageSource;
  fileName: string | null;
}

export interface CourseImageCandidate {
  id?: string;
  slug: string;
  title?: string | null;
  card_image_url?: string | null;
  aliases?: string[] | null;
}

interface ImageDirectoryEntry {
  fileName: string;
  variants: Set<string>;
}

let cachedImageListing: {
  dirPath: string;
  fetchedAtMs: number;
  entries: ImageDirectoryEntry[];
} | null = null;

let hasLoggedImageScanWarning = false;

export function clearCourseImageDirectoryCache(): void {
  cachedImageListing = null;
}

function getDefaultCoursesImageDirPath(): string {
  return path.join(process.cwd(), "public", "images", "courses");
}

export function resolveCoursesImageDirectoryPath(): string {
  const customDir = process.env.COURSES_IMAGE_DIR?.trim();
  if (!customDir) {
    return getDefaultCoursesImageDirPath();
  }
  return path.isAbsolute(customDir)
    ? customDir
    : path.join(/*turbopackIgnore: true*/ process.cwd(), customDir);
}

/**
 * Normalizes a course name/slug or image filename (without extension):
 * - Case-insensitive
 * - Treats spaces, hyphens, underscores, and `&` vs `and` interchangeably
 */
export function buildNormalizedCourseImageVariants(raw: string): string[] {
  const base = String(raw || "")
    .replace(/\.(png|jpe?g|webp|avif|svg|gif)$/i, "")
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

function readCourseImageEntries(): ImageDirectoryEntry[] {
  const dirPath = resolveCoursesImageDirectoryPath();
  const now = Date.now();

  if (
    cachedImageListing &&
    cachedImageListing.dirPath === dirPath &&
    now - cachedImageListing.fetchedAtMs < DIRECTORY_CACHE_TTL_MS
  ) {
    return cachedImageListing.entries;
  }

  let entries: ImageDirectoryEntry[] = [];
  try {
    const dirents = fs.readdirSync(/*turbopackIgnore: true*/ dirPath, {
      withFileTypes: true,
    });
    entries = dirents
      .filter((d) => {
        if (!d.isFile()) return false;
        const ext = path.extname(d.name).toLowerCase();
        return ALLOWED_IMAGE_EXTS.has(ext);
      })
      .map((d) => ({
        fileName: d.name,
        variants: new Set(buildNormalizedCourseImageVariants(d.name)),
      }))
      .sort((a, b) => a.fileName.localeCompare(b.fileName));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT" && !hasLoggedImageScanWarning) {
      hasLoggedImageScanWarning = true;
      console.warn(
        "[course-images] Unable to scan COURSES_IMAGE_DIR cleanly; falling back to card_image_url/gradient:",
        error instanceof Error ? error.message : "unknown_error"
      );
    }
    entries = [];
  }

  cachedImageListing = {
    dirPath,
    fetchedAtMs: now,
    entries,
  };

  return entries;
}

export function findLocalCourseImageFile(
  program: Pick<CourseImageCandidate, "slug" | "title" | "aliases">
): string | null {
  const candidates = [
    program.slug,
    program.title ?? "",
    ...(Array.isArray(program.aliases) ? program.aliases : []),
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  if (candidates.length === 0) return null;

  const imageEntries = readCourseImageEntries();
  if (imageEntries.length === 0) return null;

  for (const candidate of candidates) {
    const candidateVariants = buildNormalizedCourseImageVariants(candidate);
    for (const entry of imageEntries) {
      if (candidateVariants.some((cv) => entry.variants.has(cv))) {
        return entry.fileName;
      }
    }
  }

  return null;
}

function buildPublicCourseImageUrl(fileName: string): string {
  return `/images/courses/${encodeURIComponent(fileName)}`;
}

function isValidExternalOrExistingLocalImageUrl(rawUrl?: string | null): string | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      new URL(trimmed);
      return trimmed;
    } catch {
      return null;
    }
  }

  if (trimmed.startsWith("/")) {
    const decodedRel = (() => {
      try {
        return decodeURIComponent(trimmed.replace(/^\/+/, ""));
      } catch {
        return trimmed.replace(/^\/+/, "");
      }
    })();

    if (!decodedRel || decodedRel.includes("..") || decodedRel.includes("\\")) {
      return null;
    }

    const publicRoot = path.join(process.cwd(), "public");
    const absPath = path.join(/*turbopackIgnore: true*/ publicRoot, decodedRel);
    if (!absPath.startsWith(publicRoot + path.sep)) {
      return null;
    }

    try {
      if (fs.statSync(/*turbopackIgnore: true*/ absPath).isFile()) {
        return trimmed;
      }
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Resolves a course's cover image cleanly without ever returning a broken image URL:
 * 1) Name-matched file in `public/images/courses/`
 * 2) Valid `card_image_url` (existing local file under `public/` or valid http(s) URL)
 * 3) `null` (render category-gradient fallback)
 */
export function resolveCourseImageForProgram(
  program: CourseImageCandidate
): ResolvedCourseImage {
  const folderFile = findLocalCourseImageFile(program);
  if (folderFile) {
    return {
      url: buildPublicCourseImageUrl(folderFile),
      source: "folder",
      fileName: folderFile,
    };
  }

  const validUrl = isValidExternalOrExistingLocalImageUrl(program.card_image_url);
  if (validUrl) {
    return {
      url: validUrl,
      source: "url",
      fileName: null,
    };
  }

  return {
    url: null,
    source: "fallback",
    fileName: null,
  };
}
