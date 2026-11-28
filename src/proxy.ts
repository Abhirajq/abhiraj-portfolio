import { NextResponse, type NextRequest } from "next/server";
import { caseSlugFromPath, isCaseStudySlug } from "@/lib/case-studies";

/**
 * Case-study pages and their social images are prerendered for the featured slugs only. With
 * Cache Components, a request for any other slug would stream the prerendered shell with a 200
 * (and render a fresh cache entry) before the page could call notFound(). Rejecting unknown slugs
 * here, before rendering starts, makes them a real 404 that renders nothing new
 * (see node_modules/next/dist/docs/01-app/02-guides/streaming.md).
 */
export function proxy(request: NextRequest) {
  const slug = caseSlugFromPath(request.nextUrl.pathname);
  if (slug !== null && isCaseStudySlug(slug)) return NextResponse.next();
  // Rewrite to a path with no route: the router renders app/not-found.tsx with status 404.
  return NextResponse.rewrite(new URL("/_unknown-case-study", request.url));
}

export const config = {
  matcher: ["/work/:slug", "/work/:slug/:path*"],
};
