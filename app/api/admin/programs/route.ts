import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { validateSyllabusUrl } from "@/lib/syllabus";
import {
  getPrograms,
  createProgram,
} from "@/services/program.service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const programs = await getPrograms();

    return NextResponse.json(
      {
        success: true,
        data: programs,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch programs",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const body = await req.json();

    if (body && typeof body === "object" && "syllabus_url" in body) {
      const check = validateSyllabusUrl(body.syllabus_url);
      if (!check.valid) {
        return NextResponse.json(
          {
            success: false,
            message: check.error || "Invalid syllabus URL.",
            code: "INVALID_SYLLABUS_URL",
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      body.syllabus_url = check.normalized ? String(body.syllabus_url).trim() : null;
    }

    const program = await createProgram(body);

    return NextResponse.json(
      {
        success: true,
        data: program,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "23505" &&
      "constraint" in error &&
      (error as { constraint: string }).constraint === "programs_slug_key"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A program with this slug already exists. Please choose a different slug.",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create program",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
