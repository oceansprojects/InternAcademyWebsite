import { NextResponse } from "next/server";
import { extractDbErrorCause } from "@/lib/db";
import { getPublishedEnquiryCourses } from "@/services/enquiry.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const courses = await getPublishedEnquiryCourses();
    return NextResponse.json(
      {
        success: true,
        data: courses,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/enquiry/courses Error]:", extractDbErrorCause(error));
    return NextResponse.json(
      {
        success: false,
        message: "Failed to load courses.",
        code: "SERVER_ERROR",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
