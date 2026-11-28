import type { MetadataRoute } from "next";
import { siteUrl, siteUrlConfigured } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  if (!siteUrlConfigured) {
    // No canonical URL configured (see src/lib/site.ts): keep this deployment out of search indexes.
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
