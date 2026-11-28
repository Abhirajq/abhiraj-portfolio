import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { resolveSiteUrl } from "./src/lib/site";

/**
 * A production build without a canonical URL would bake http://localhost:3000 into canonical
 * links, Open Graph tags, JSON-LD and the sitemap, so it fails instead. On Vercel the production
 * domain is picked up automatically. For a local production build, put
 * NEXT_PUBLIC_SITE_URL=http://localhost:3000 in .env.local (see README).
 */
function assertSiteUrl(phase: string) {
  if (phase === PHASE_PRODUCTION_BUILD && !resolveSiteUrl().configured) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL is not set. Set it to the site's public origin (e.g. https://abhiraj.dev) " +
        "in the build environment, or in .env.local for a local production build.",
    );
  }
}

const isDev = process.env.NODE_ENV === "development";
/** Only ask browsers to upgrade subresources when the site itself is served over https. On an
 * http origin (local production builds) WebKit would otherwise request every asset over https and fail. */
const servedOverHttps = resolveSiteUrl().url.startsWith("https://");

/**
 * Content Security Policy without nonces (see the bundled Next.js CSP guide).
 * Every page is prerendered, and per-request nonces would force dynamic rendering.
 * 'unsafe-inline' scripts cover Next's inline bootstrap, the static `js` class flag and JSON-LD.
 * No user-supplied content is ever rendered as HTML. Trade-off documented in docs/SECURITY.md.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  "worker-src 'self'",
  ...(servedOverHttps && !isDev ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Same URL across résumé updates: cache for a day, then revalidate (public/ files default to max-age=0).
        source: "/Abhiraj_Govind_Resume.pdf",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, must-revalidate" }],
      },
    ];
  },
  async rewrites() {
    // Crawlers and some browsers request /favicon.ico directly; serve the SVG icon.
    return [{ source: "/favicon.ico", destination: "/icon.svg" }];
  },
};

export default function config(phase: string): NextConfig {
  assertSiteUrl(phase);
  return nextConfig;
}
