import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/env";
import { getPublishedPrograms } from "@/services/program.service";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppUrl().replace(/\/$/, "");
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/courses`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/jobs`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/enquiry`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/company`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];

  const programs = await getPublishedPrograms();
  const courseRoutes: MetadataRoute.Sitemap = programs.map((p: any) => ({
    url: `${baseUrl}/courses/${p.slug}`,
    lastModified: p.updated_at ? new Date(p.updated_at) : now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  return [...staticRoutes, ...courseRoutes];
}
