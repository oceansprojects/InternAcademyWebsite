import { NextResponse } from "next/server";
import { getPublishedSuccessStories } from "@/services/success-story.service";

export async function GET() {
  try {
    const stories = await getPublishedSuccessStories();
    return NextResponse.json(
      {
        success: true,
        data: stories,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/success-stories Error]:", error);
    return NextResponse.json(
      { success: false, data: [] },
      { status: 500 }
    );
  }
}
