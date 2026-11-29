import { describe, expect, it } from "vitest";
import {
  about,
  earlierProjects,
  evidenceSources,
  featuredProjects,
  numberWord,
  profile,
  projects,
  recognition,
  roles,
  sectionCopy,
  skillGroups,
  timeline,
} from "@/content";

/** Collect every string in a nested structure. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => strings(v, out));
  return out;
}

describe("content integrity", () => {
  it("has unique project slugs", () => {
    const slugs = projects.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("has unique role ids and skill names", () => {
    expect(new Set(roles.map((r) => r.id)).size).toBe(roles.length);
    const names = skillGroups.flatMap((g) => g.skills.map((s) => s.name));
    expect(new Set(names).size).toBe(names.length);
  });

  it("only references evidence sources that exist", () => {
    const known = new Set(evidenceSources.map((s) => s.id));
    for (const group of skillGroups) {
      for (const skill of group.skills) {
        expect(skill.evidence.length, `${skill.name} has no evidence`).toBeGreaterThan(0);
        for (const id of skill.evidence) expect(known.has(id), `${skill.name} → ${id}`).toBe(true);
      }
    }
  });

  it("only links roles to projects that exist", () => {
    const slugs = new Set(projects.map((p) => p.slug));
    for (const role of roles) for (const slug of role.projects) expect(slugs.has(slug), slug).toBe(true);
  });

  it("points evidence-source case study links at featured projects", () => {
    const featured = new Set(featuredProjects.map((p) => p.slug));
    for (const source of evidenceSources) {
      const match = source.href?.match(/^\/work\/([^/#?]+)$/);
      if (match) expect(featured.has(match[1] as never), source.href).toBe(true);
    }
  });

  it("uses https for every external link", () => {
    const hrefs = [
      profile.links.github.href,
      profile.links.linkedin.href,
      ...projects.flatMap((p) => p.links.map((l) => l.href)),
      ...recognition.flatMap((r) => (r.href ? [r.href] : [])),
      ...evidenceSources.flatMap((s) => (s.href ? [s.href] : [])),
    ];
    for (const href of hrefs) {
      const internal = href.startsWith("/");
      expect(internal || href.startsWith("https://"), href).toBe(true);
    }
  });

  it("gives featured projects complete case studies", () => {
    expect(featuredProjects.length).toBeGreaterThanOrEqual(3);
    for (const p of featuredProjects) {
      expect(p.architecture.length, p.slug).toBeGreaterThanOrEqual(4);
      for (const key of ["problem", "approach", "contribution", "challenges", "outcome", "stack", "sources"] as const) {
        expect(p[key].length, `${p.slug}.${key}`).toBeGreaterThan(0);
      }
      for (const text of strings(p)) expect(text.trim().length, `${p.slug} has an empty string`).toBeGreaterThan(0);
    }
  });

  it("does not link confidential projects to repositories", () => {
    for (const p of projects.filter((x) => x.confidential)) {
      expect(p.links, p.slug).toHaveLength(0);
      // The status shown on the row says why there's no link.
      expect(p.status.toLowerCase(), p.slug).toMatch(/private|company/);
    }
  });

  it("links only to the owner's own repositories (company work stays unlinked)", () => {
    for (const p of projects) {
      for (const link of p.links) {
        expect(link.href, `${p.slug}: ${link.href}`).toMatch(/^https:\/\/github\.com\/Abhirajq\//);
      }
    }
  });

  it("contains no percentage metric claims (unverified metrics were removed)", () => {
    const copy = strings([projects, roles, about, profile, recognition, timeline]);
    for (const text of copy) expect(text, text).not.toMatch(/\d\s?%/);
  });

  it("contains no placeholder text", () => {
    const copy = strings([projects, roles, about, profile, recognition, timeline, skillGroups]);
    for (const text of copy) expect(text, text).not.toMatch(/lorem ipsum|TODO|TBD|placeholder|\[.*?\]/i);
  });

  it("does not publish the phone number", () => {
    // No phone-number-like digit runs (10+ digits with spaces, dots, dashes or parentheses) in any published string.
    for (const text of strings([projects, roles, about, profile, recognition, timeline])) {
      for (const run of text.match(/\+?\d[\d ().-]{6,}\d/g) ?? []) {
        expect(run.replace(/\D/g, "").length, `phone-like digits in "${text}"`).toBeLessThan(10);
      }
    }
  });

  it("formats dates as ISO months", () => {
    for (const role of roles) {
      expect(role.start).toMatch(/^\d{4}-\d{2}$/);
      if (role.end !== null) {
        expect(role.end).toMatch(/^\d{4}-\d{2}$/);
        expect(role.end >= role.start, role.id).toBe(true);
      }
    }
    expect(roles.filter((r) => r.end === null).length).toBeLessThanOrEqual(1);
  });

  it("states availability consistently when set", () => {
    const a = profile.availability;
    if (!a) return;
    expect(a.from).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
    expect(a.roles.length).toBeGreaterThan(0);
    expect(a.arrangement.trim()).not.toBe("");
    // The contact lead names every role area and the arrangement.
    for (const role of a.roles) expect(sectionCopy.contact.lead).toContain(role);
    expect(sectionCopy.contact.lead.toLowerCase()).toContain(a.arrangement.toLowerCase());
  });

  it("describes no role as current once every role has ended", () => {
    if (roles.some((r) => r.end === null)) return;
    expect(profile.readout.map((r) => r.label)).not.toContain("Now");
    const published = strings([projects, roles, about, profile, recognition, timeline, sectionCopy]);
    for (const text of published) {
      expect(text, text).not.toMatch(/[–-]\s*present\b|\bcurrent role\b|\bcurrently\b/i);
      expect(text, text).not.toMatch(/\b(?:I'm|I am|works?) (?:a \w+ )?(?:\w+ )?at Ethara\b/i);
    }
  });
  it("section copy states counts that match the data", () => {
    // The Work and Experience intros say "from/at <organization>": that must hold for every item counted.
    for (const p of featuredProjects) expect(p.organization, p.slug).toBe(profile.organization);
    for (const r of roles) expect(r.organization, r.id).toBe(profile.organization);
    expect(sectionCopy.work.intro.startsWith(`${numberWord(featuredProjects.length)} `)).toBe(true);
    expect(sectionCopy.work.earlierIntro.startsWith(`${numberWord(earlierProjects.length)} `)).toBe(true);
    expect(sectionCopy.experience.intro.startsWith(`${numberWord(roles.length)} `)).toBe(true);
    expect(numberWord(3)).toBe("Three");
    expect(numberWord(12)).toBe("12");
  });

  it("uses descriptive link labels (no two links share a generic label)", () => {
    const labels = projects.flatMap((p) => p.links.map((l) => l.label));
    expect(new Set(labels).size).toBe(labels.length);
    for (const label of labels) expect(label).not.toMatch(/^(repository|link|here|github)$/i);
  });

  it("has unique section indices", () => {
    const indices = Object.values(sectionCopy)
      .map((s) => ("index" in s ? s.index : null))
      .filter(Boolean);
    expect(new Set(indices).size).toBe(indices.length);
  });
});
