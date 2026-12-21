import { NextResponse } from "next/server"

import { sql } from "@/lib/db"
import { getBlogArticles, type BlogArticle } from "@/lib/blog-feed"

export const dynamic = "force-dynamic"

interface DbBlogFetchResult {
  articles: BlogArticle[]
  slugs: string[]
}

async function fetchPublishedDbBlogs(): Promise<DbBlogFetchResult> {
  const rows = await sql`
    SELECT
      slug,
      title,
      excerpt,
      content,
      cover_image_url,
      category,
      author_name,
      published_at,
      created_at
    FROM blog_posts
    WHERE status = 'published'
    ORDER BY is_featured DESC, published_at DESC NULLS LAST, created_at DESC
    LIMIT 30
  `

  const articles: BlogArticle[] = rows.map((row: Record<string, any>) => ({
    source: {
      id: "internacademy",
      name: "InternAcademy",
    },
    author: row.author_name ? String(row.author_name) : "InternAcademy Editorial",
    title: String(row.title),
    description: row.excerpt ? String(row.excerpt) : null,
    url: `/blog#${String(row.slug)}`,
    urlToImage: row.cover_image_url
      ? String(row.cover_image_url)
      : "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
    publishedAt: new Date(row.published_at || row.created_at || Date.now()).toISOString(),
    content: row.content ? String(row.content) : null,
    category: row.category ? String(row.category) : "Technology",
  }))

  const slugs = rows.map((row: Record<string, any>) => String(row.slug).trim().toLowerCase())
  return { articles, slugs }
}

function extractSlugToken(rawUrl: string): string {
  const hashPart = rawUrl.split("#")[1]
  if (hashPart) return hashPart.trim().toLowerCase()
  const pathPart = rawUrl.split("?")[0].split("/").filter(Boolean).pop()
  return (pathPart || "").trim().toLowerCase()
}

export async function GET() {
  try {
    let dbArticles: BlogArticle[] = []
    let dbSlugList: string[] = []
    try {
      const dbResult = await fetchPublishedDbBlogs()
      dbArticles = dbResult.articles
      dbSlugList = dbResult.slugs
    } catch (dbErr) {
      console.error("Blog DB fetch skipped:", dbErr)
    }

    const rssArticles = await getBlogArticles()
    const dbTitleSet = new Set(
      dbArticles.map((article) => article.title.trim().toLowerCase())
    )
    const dbSlugSet = new Set(dbSlugList)

    const dedupedRss = rssArticles.filter((article) => {
      const normalizedTitle = article.title.trim().toLowerCase()
      const urlSlug = extractSlugToken(article.url)
      if (dbTitleSet.has(normalizedTitle)) return false
      if (urlSlug && dbSlugSet.has(urlSlug)) return false
      return true
    })

    const isRssFallbackOnly =
      dbArticles.length === 0 &&
      rssArticles.every((article) => article.source.name === "InternAcademy")

    const combined = [...dbArticles, ...dedupedRss]

    return NextResponse.json(combined, {
      headers: {
        "Cache-Control": isRssFallbackOnly
          ? "no-store"
          : "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
        "x-blog-source":
          dbArticles.length > 0
            ? "db+rss"
            : isRssFallbackOnly
              ? "fallback"
              : "rss-cache",
      },
    })
  } catch (error) {
    console.error("Blog API Error:", error)

    return NextResponse.json([], {
      status: 500,
    })
  }
}
