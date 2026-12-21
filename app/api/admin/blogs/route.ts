import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { notifySubscribersOnPublish } from "@/services/blog-notification.service";
import {
  blogPayloadSchema,
  calculateReadTimeMinutes,
} from "@/validators/blog.validator";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    const posts = await sql`
      SELECT
        id,
        slug,
        title,
        excerpt,
        cover_image_url,
        status,
        published_at,
        notification_sent_at,
        read_time_mins,
        category,
        author_name,
        author_avatar_url,
        tags,
        is_featured,
        meta_title,
        meta_description,
        created_at,
        updated_at
      FROM blog_posts
      ORDER BY created_at DESC
    `;

    return NextResponse.json(
      {
        success: true,
        data: posts,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/admin/blogs Error]:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch blog posts" },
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
    const parsed = blogPayloadSchema.safeParse(body);

    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Invalid blog post data.";
      return NextResponse.json(
        {
          success: false,
          message: firstError,
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const input = parsed.data;
    const isPublished = input.status === "published";
    const publishedAt = isPublished ? new Date().toISOString() : null;
    const computedReadTime =
      input.read_time_mins ?? calculateReadTimeMinutes(input.content);

    let authorId: string | null = authCheck.session?.user?.id || null;
    if (!authorId && authCheck.session?.user?.email) {
      const userRows = await sql`
        SELECT id FROM users WHERE email = ${authCheck.session.user.email} LIMIT 1
      `;
      authorId = userRows[0]?.id ? String(userRows[0].id) : null;
    }
    if (!authorId) {
      const fallbackAdmin = await sql`
        SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1
      `;
      authorId = fallbackAdmin[0]?.id ? String(fallbackAdmin[0].id) : null;
    }

    if (!authorId) {
      return NextResponse.json(
        { success: false, message: "No author user record available." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const newPostRes = await sql`
      INSERT INTO blog_posts (
        author_id,
        title,
        slug,
        excerpt,
        content,
        cover_image_url,
        status,
        published_at,
        read_time_mins,
        category,
        author_name,
        author_avatar_url,
        tags,
        meta_title,
        meta_description,
        is_featured
      )
      VALUES (
        ${authorId},
        ${input.title},
        ${input.slug},
        ${input.excerpt},
        ${input.content},
        ${input.cover_image_url},
        ${input.status}::post_status,
        ${publishedAt},
        ${computedReadTime},
        ${input.category},
        ${input.author_name || authCheck.session?.user?.name || "InternAcademy Editorial"},
        ${input.author_avatar_url},
        ${input.tags},
        ${input.meta_title},
        ${input.meta_description},
        ${input.is_featured}
      )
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

    const post = newPostRes[0];

    if (isPublished && post) {
      void notifySubscribersOnPublish({
        id: post.id,
        title: post.title,
        excerpt: post.excerpt,
        slug: post.slug,
        cover_image_url: post.cover_image_url,
        published_at: post.published_at,
      });
    }

    revalidateTag("blog-posts", { expire: 0 });
    revalidatePath("/api/blogs");
    revalidatePath("/blog");

    return NextResponse.json(
      {
        success: true,
        message: isPublished
          ? "Blog post published successfully! Subscriber notifications triggered."
          : "Blog post created as draft.",
        data: post,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    console.error("[POST /api/admin/blogs Error]:", error);
    const pgErr = error as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json(
        { success: false, message: "A blog post with this slug already exists." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create blog post" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
