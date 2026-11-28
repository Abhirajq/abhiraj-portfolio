import { describe, expect, it } from "vitest";
import { resolveSiteUrl } from "@/lib/site";
import { isExternal } from "@/lib/nav";

describe("resolveSiteUrl", () => {
  it("prefers NEXT_PUBLIC_SITE_URL and strips trailing slashes", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://abhiraj.dev/" })).toEqual({
      url: "https://abhiraj.dev",
      configured: true,
    });
  });

  it("falls back to the Vercel production domain", () => {
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "portfolio.vercel.app" })).toEqual({
      url: "https://portfolio.vercel.app",
      configured: true,
    });
  });

  it("rejects values that aren't absolute http(s) URLs and reduces paths to the origin", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "abhiraj.dev" }).configured).toBe(false);
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "ftp://abhiraj.dev" }).configured).toBe(false);
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://abhiraj.dev/portfolio/" }).url).toBe("https://abhiraj.dev");
  });

  it("reports an unconfigured localhost fallback (pages are then noindex)", () => {
    expect(resolveSiteUrl({})).toEqual({ url: "http://localhost:3000", configured: false });
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "   " }).configured).toBe(false);
  });
});

describe("isExternal", () => {
  it("detects absolute http(s) links only", () => {
    expect(isExternal("https://github.com/Abhirajq")).toBe(true);
    expect(isExternal("HTTP://example.com")).toBe(true);
    expect(isExternal("/work/proving-ground")).toBe(false);
    expect(isExternal("mailto:a@b.co")).toBe(false);
    expect(isExternal("//evil.example")).toBe(false);
  });
});
