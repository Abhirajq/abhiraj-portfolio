import { featuredProjects } from "@/content/projects";

/** Slugs that have a prerendered case study. */
const KNOWN = new Set<string>(featuredProjects.map((p) => p.slug));

/** True when `slug` names a case study. Exact, case-sensitive match only. */
export function isCaseStudySlug(slug: string): boolean {
  return KNOWN.has(slug);
}

/** The slug segment of a /work/... pathname ("/work/proving-ground/opengraph-image" → "proving-ground"), else null. */
export function caseSlugFromPath(pathname: string): string | null {
  const match = /^\/work\/([^/]+)(?:\/.*)?$/.exec(pathname);
  return match ? match[1] : null;
}
