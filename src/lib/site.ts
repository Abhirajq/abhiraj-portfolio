/**
 * Canonical site URL, resolved on the server at build time.
 *
 * Production: set NEXT_PUBLIC_SITE_URL to the public origin (e.g. https://abhiraj.dev). On Vercel,
 * the production domain is used automatically when it's unset. With neither (or with a value that
 * isn't an absolute http(s) URL), the URL is reported as unconfigured: `next build` then fails
 * (next.config.ts), and if the code ever runs that way anyway every page is marked noindex.
 */
export function resolveSiteUrl(env: Record<string, string | undefined> = process.env): {
  url: string;
  configured: boolean;
} {
  const explicit = toOrigin(env.NEXT_PUBLIC_SITE_URL);
  if (explicit) return { url: explicit, configured: true };
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const vercelOrigin = vercel ? toOrigin(`https://${vercel}`) : null;
  if (vercelOrigin) return { url: vercelOrigin, configured: true };
  return { url: "http://localhost:3000", configured: false };
}

/** The origin of an absolute http(s) URL ("https://a.dev/x/" → "https://a.dev"), else null. */
function toOrigin(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

const resolved = resolveSiteUrl();

export const siteUrl = resolved.url;
export const siteUrlConfigured = resolved.configured;
