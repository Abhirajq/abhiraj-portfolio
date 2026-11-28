import type { MetadataRoute } from "next";
import { featuredProjects, profile } from "@/content";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  // Content-driven date: update profile.contentUpdated when copy changes (no clock reads while prerendering).
  const lastModified = profile.contentUpdated;
  return [
    { url: `${siteUrl}/`, lastModified, changeFrequency: "monthly", priority: 1 },
    ...featuredProjects.map((p) => ({
      url: `${siteUrl}/work/${p.slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
