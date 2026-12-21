import fs from "node:fs";
import { NextResponse } from "next/server";
import {
  getProgramBySlugOrAlias,
  getProgramSlugAliasesByProgramId,
} from "@/services/program.service";
import {
  findLocalSyllabusFile,
  getSafeLocalSyllabusAbsolutePath,
} from "@/lib/syllabus-files";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const cleanSlug = String(slug || "").trim();

    if (!cleanSlug || cleanSlug.length > 180 || !/^[a-z0-9-]+$/i.test(cleanSlug)) {
      return NextResponse.json(
        { success: false, message: "Invalid program slug." },
        { status: 400 }
      );
    }

    const program = await getProgramBySlugOrAlias(cleanSlug);
    if (!program) {
      return NextResponse.json(
        { success: false, message: "Program not found." },
        { status: 404 }
      );
    }

    const aliases = await getProgramSlugAliasesByProgramId(program.id);
    const matchedFile = findLocalSyllabusFile({
      slug: program.slug,
      title: program.title,
      aliases,
    });

    if (!matchedFile) {
      return NextResponse.json(
        { success: false, message: "Syllabus PDF not found for this program." },
        { status: 404 }
      );
    }

    const safeAbsPath = getSafeLocalSyllabusAbsolutePath(matchedFile);
    if (!safeAbsPath) {
      return NextResponse.json(
        { success: false, message: "Syllabus PDF unavailable." },
        { status: 404 }
      );
    }

    const fileBuffer = fs.readFileSync(/*turbopackIgnore: true*/ safeAbsPath);
    const url = new URL(req.url);
    const isInline = url.searchParams.get("inline") === "1" && url.searchParams.get("download") !== "1";
    const safeDownloadName = matchedFile.replace(/["\\\r\n]/g, "_");
    const dispositionType = isInline ? "inline" : "attachment";

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${dispositionType}; filename="${safeDownloadName}"`,
        "Content-Length": String(fileBuffer.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    });
  } catch (error) {
    console.error("[GET /api/syllabus/[slug] Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to serve syllabus PDF." },
      { status: 500 }
    );
  }
}
