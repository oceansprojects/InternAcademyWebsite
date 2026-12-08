import { NextResponse } from "next/server";
import { getPublishedEnquiryCourses } from "@/services/enquiry.service";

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
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    console.error(
      "[GET /api/enquiry/courses Error]:",
      error instanceof Error ? error.message : "unknown_error"
    );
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
