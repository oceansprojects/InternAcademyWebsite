import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export async function GET() {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  return NextResponse.json(
    {
      success: true,
      uploadEnabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!blobToken) {
    return NextResponse.json(
      {
        success: false,
        message: "Paste an image URL (file upload needs storage configured)",
        uploadEnabled: false,
      },
      { status: 501, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || typeof file !== "object" || !("arrayBuffer" in file)) {
      return NextResponse.json(
        { success: false, message: "No image file provided." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const uploadFile = file as File;
    if (uploadFile.size <= 0 || uploadFile.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, message: "Image must be under 5 MB." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (uploadFile.type && !uploadFile.type.startsWith("image/")) {
      return NextResponse.json(
        {
          success: false,
          message: "Only image files (PNG, JPG, WEBP) are allowed.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const nameParts = String(uploadFile.name || "photo.png").split(".");
    const rawExt =
      nameParts.length > 1 ? `.${nameParts.pop()!.toLowerCase()}` : ".png";
    const ext = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : ".png";
    const objectKey = `success-stories/story_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}${ext}`;

    const bytes = await uploadFile.arrayBuffer();
    const blobRes = await fetch(
      `https://blob.vercel-storage.com/${encodeURIComponent(objectKey)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${blobToken}`,
          "x-api-version": "7",
          "x-content-type": uploadFile.type || "application/octet-stream",
        },
        body: bytes,
      }
    );

    if (!blobRes.ok) {
      throw new Error(`Storage provider responded with HTTP ${blobRes.status}`);
    }

    const blobJson = (await blobRes.json()) as { url?: string };
    if (!blobJson?.url) {
      throw new Error("Storage provider did not return an image URL.");
    }

    return NextResponse.json(
      {
        success: true,
        url: blobJson.url,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[POST /api/admin/success-stories/upload Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to upload image." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
