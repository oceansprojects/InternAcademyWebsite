import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { validateSyllabusUrl } from "@/lib/syllabus";
import {
  getProgramById,
  updateProgram,
  deleteProgram,
} from "@/services/program.service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;

    const program = await getProgramById(id);

    if (!program) {
      return NextResponse.json(
        {
          success: false,
          message: "Program not found",
        },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: program,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Internal Server Error",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;
    const body = await request.json();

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

    const updated = await updateProgram(id, body);

    if (!updated) {
      return NextResponse.json(
        {
          success: false,
          message: "Program not found",
        },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: updated,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update program",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;

    await deleteProgram(id);

    return NextResponse.json(
      {
        success: true,
        message: "Program deleted successfully",
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete program",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
