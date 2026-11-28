import { describe, expect, it } from "vitest";
import { buildCaseStudyStructuredData, buildStructuredData, serializeJsonLd } from "@/lib/structured-data";
import { featuredProjects, profile, roles } from "@/content";

describe("serializeJsonLd", () => {
  it("escapes < so content can't close the script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("buildStructuredData", () => {
  it("describes the person with profile links", () => {
    const data = buildStructuredData();
    const person = data["@graph"].find((n) => n["@type"] === "Person") as Record<string, unknown>;
    expect(person.name).toBe(profile.name);
    expect(person.sameAs).toEqual([profile.links.github.href, profile.links.linkedin.href]);
    expect(serializeJsonLd(data)).not.toContain("<");
  });

  it("names an employer only while a role is current", () => {
    const person = buildStructuredData()["@graph"].find((n) => n["@type"] === "Person") as Record<string, unknown>;
    const current = roles.find((r) => r.end === null);
    if (current) expect(person.worksFor).toEqual({ "@type": "Organization", name: current.organization });
    else expect("worksFor" in person).toBe(false);
  });
});

describe("buildCaseStudyStructuredData", () => {
  it("describes each case study with a breadcrumb and links it to the person", () => {
    for (const project of featuredProjects) {
      const data = buildCaseStudyStructuredData(project);
      const work = data["@graph"][0] as Record<string, unknown>;
      expect(work["@type"]).toBe("CreativeWork");
      expect(work.name).toBe(project.title);
      expect(String(work.url)).toMatch(new RegExp(`/work/${project.slug}$`));
      expect(work.author).toEqual({ "@id": expect.stringMatching(/#person$/) });
      const crumbs = data["@graph"][1] as { itemListElement: { position: number }[] };
      expect(crumbs.itemListElement.map((c) => c.position)).toEqual([1, 2, 3]);
      expect(serializeJsonLd(data)).not.toContain("<");
    }
  });
});
