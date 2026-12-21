import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { duplicateProgram } from "@/services/program.service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;
    const cloned = await duplicateProgram(id);

    if (!cloned) {
      return NextResponse.json(
        { success: false, message: "Program not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Program duplicated as draft.",
        data: cloned,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[POST /api/admin/programs/[id]/duplicate Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to duplicate program." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
