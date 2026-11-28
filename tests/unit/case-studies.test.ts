import { describe, expect, it } from "vitest";
import { caseSlugFromPath, isCaseStudySlug } from "@/lib/case-studies";
import { featuredProjects, earlierProjects } from "@/content";

describe("case-study routing guard (used by src/proxy.ts)", () => {
  it("accepts exactly the featured slugs", () => {
    for (const p of featuredProjects) expect(isCaseStudySlug(p.slug)).toBe(true);
    for (const p of earlierProjects) expect(isCaseStudySlug(p.slug)).toBe(false);
    expect(isCaseStudySlug("AGENT-EVAL-HARNESS")).toBe(false);
    expect(isCaseStudySlug("proving-ground ")).toBe(false);
    expect(isCaseStudySlug("")).toBe(false);
  });

  it("extracts the slug from page and nested paths", () => {
    expect(caseSlugFromPath("/work/proving-ground")).toBe("proving-ground");
    expect(caseSlugFromPath("/work/proving-ground/opengraph-image")).toBe("proving-ground");
    expect(caseSlugFromPath("/work/junk/opengraph-image")).toBe("junk");
    expect(caseSlugFromPath("/work/proving-ground/")).toBe("proving-ground");
    expect(caseSlugFromPath("/work")).toBeNull();
    expect(caseSlugFromPath("/")).toBeNull();
  });
});
