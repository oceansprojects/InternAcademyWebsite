import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import {
  blogPatchSchema,
  calculateReadTimeMinutes,
} from "@/validators/blog.validator";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(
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
    const rows = await sql`
      SELECT
        id,
        slug,
        title,
        excerpt,
        content,
        cover_image_url,
        status,
        published_at,
        notification_sent_at,
        read_time_mins,
        category,
        author_name,
        author_avatar_url,
        tags,
        meta_title,
        meta_description,
        is_featured,
        created_at,
        updated_at
      FROM blog_posts
      WHERE id = ${id}
      LIMIT 1
    `;

    if (!rows[0]) {
      return NextResponse.json(
        { success: false, message: "Blog post not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: true, data: rows[0] },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/admin/blogs/[id] Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch blog post." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const { id } = await params;
    const existingRows = await sql`
      SELECT * FROM blog_posts WHERE id = ${id} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Blog post not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const body = await req.json();
    const parsed = blogPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid blog update.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const patch = parsed.data;
    const nextContent =
      patch.content !== undefined ? patch.content : existing.content;
    const nextStatus =
      patch.status !== undefined ? patch.status : existing.status;
    const nextReadTime =
      patch.read_time_mins !== undefined && patch.read_time_mins !== null
        ? patch.read_time_mins
        : patch.content !== undefined
        ? calculateReadTimeMinutes(nextContent)
        : existing.read_time_mins ?? calculateReadTimeMinutes(nextContent);

    const nextPublishedAt =
      nextStatus === "published"
        ? existing.published_at || new Date().toISOString()
        : existing.published_at;

    const rows = await sql`
      UPDATE blog_posts
      SET
        title = ${patch.title !== undefined ? patch.title : existing.title},
        slug = ${patch.slug !== undefined ? patch.slug : existing.slug},
        excerpt = ${patch.excerpt !== undefined ? patch.excerpt : existing.excerpt},
        content = ${nextContent},
        cover_image_url = ${
          patch.cover_image_url !== undefined
            ? patch.cover_image_url
            : existing.cover_image_url
        },
        status = ${nextStatus}::post_status,
        published_at = ${nextPublishedAt},
        read_time_mins = ${nextReadTime},
        category = ${patch.category !== undefined ? patch.category : existing.category},
        author_name = ${
          patch.author_name !== undefined
            ? patch.author_name
            : existing.author_name
        },
        author_avatar_url = ${
          patch.author_avatar_url !== undefined
            ? patch.author_avatar_url
            : existing.author_avatar_url
        },
        tags = ${patch.tags !== undefined ? patch.tags : existing.tags || []},
        meta_title = ${
          patch.meta_title !== undefined ? patch.meta_title : existing.meta_title
        },
        meta_description = ${
          patch.meta_description !== undefined
            ? patch.meta_description
            : existing.meta_description
        },
        is_featured = ${
          patch.is_featured !== undefined
            ? patch.is_featured
            : existing.is_featured
        },
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING
        id,
        slug,
        title,
        excerpt,
        content,
        cover_image_url,
        status,
        published_at,
        notification_sent_at,
        read_time_mins,
        category,
        author_name,
        author_avatar_url,
        tags,
        meta_title,
        meta_description,
        is_featured,
        created_at,
        updated_at
    `;

    revalidateTag("blog-posts", { expire: 0 });
    revalidatePath("/api/blogs");
    revalidatePath("/blog");

    return NextResponse.json(
      {
        success: true,
        message: "Blog post updated.",
        data: rows[0],
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    console.error("[PATCH /api/admin/blogs/[id] Error]:", error);
    const pgErr = error as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json(
        { success: false, message: "A blog post with this slug already exists." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to update blog post." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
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
    const rows = await sql`
      DELETE FROM blog_posts
      WHERE id = ${id}
      RETURNING id
    `;

    if (!rows.length) {
      return NextResponse.json(
        { success: false, message: "Blog post not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    revalidateTag("blog-posts", { expire: 0 });
    revalidatePath("/api/blogs");
    revalidatePath("/blog");

    return NextResponse.json(
      { success: true, message: "Blog post deleted." },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[DELETE /api/admin/blogs/[id] Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to delete blog post." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
