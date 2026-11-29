/**
 * Content database types. Every user-visible fact on the site comes from
 * src/content and is traceable to a source listed in docs/CONTENT_SOURCES.md.
 */

/** Where a claim comes from. Rendered as small "src:" annotations. */
export type SourceKind = "resume" | "repository" | "project-docs" | "linkedin";

export interface ExternalLink {
  label: string;
  href: string;
}

/** Identifiers that a skill can point to as evidence of use. */
export type EvidenceId =
  | "proving-ground"
  | "task-triad"
  | "agent-eval-harness"
  | "multimodal-rag"
  | "audio-deepfake"
  | "role-swe"
  | "role-intern"
  | "education"
  | "resume";

export interface Profile {
  name: string;
  shortName: string;
  initials: string;
  role: string;
  /** Most recent employer, where the featured work was done. Not presented as a current employer. */
  organization: string;
  /** Large hero statement. */
  headline: string;
  /** One-paragraph hero lead. */
  lead: string;
  /** Meta description / social description. */
  summary: string;
  email: string;
  links: {
    github: ExternalLink & { handle: string };
    linkedin: ExternalLink & { handle: string };
  };
  resume: {
    href: string;
    fileName: string;
  };
  /** ISO date (YYYY-MM-DD) of the last content review; drives the sitemap's lastModified. */
  contentUpdated: string;
  /** Short facts shown in the hero readout strip. */
  readout: { label: string; value: string }[];
  /** Job-search status. Set to null to remove every "open to work" mention from the site. */
  availability: Availability | null;
}

export interface Availability {
  /** ISO month the owner can start, e.g. "2026-12". From that month on the site says "available now". */
  from: string;
  /** Role areas, in display order. */
  roles: string[];
  /** Work arrangement, e.g. "Remote, hybrid or on-site". Never a location. */
  arrangement: string;
}

export interface AboutContent {
  statement: string;
  paragraphs: string[];
  principles: { title: string; body: string; source: string }[];
  strengths: { title: string; body: string }[];
}

export interface Role {
  id: Extract<EvidenceId, "role-swe" | "role-intern">;
  title: string;
  organization: string;
  /** ISO month, e.g. "2026-07". */
  start: string;
  /** ISO month, or null when current. */
  end: string | null;
  summary: string;
  points: string[];
  stack: string[];
  /** Project slugs connected to this role. */
  projects: ProjectSlug[];
}

export interface TimelineEvent {
  date: string;
  label: string;
  detail: string;
  kind: "education" | "publication" | "role" | "milestone";
}

export type ProjectSlug =
  | "proving-ground"
  | "task-triad"
  | "agent-eval-harness"
  | "multimodal-rag"
  | "audio-deepfake";

export interface ArchitectureStep {
  /** Short node label (1–3 words). */
  label: string;
  /** What happens at this stage (1–2 sentences). */
  detail: string;
}

export interface Project {
  slug: ProjectSlug;
  title: string;
  /** Organization or context, e.g. "Ethara AI". */
  organization: string;
  /** Category line, e.g. "DevOps RL environment". */
  category: string;
  period: string;
  tier: "featured" | "earlier";
  /** Repository visibility and maturity, stated plainly. */
  status: string;
  /** One sentence, used on cards and in metadata. */
  tagline: string;
  summary: string;
  problem: string[];
  approach: string[];
  architecture: ArchitectureStep[];
  /** Optional worked example, e.g. a sample task. */
  example?: { title: string; body: string[] };
  contribution: string[];
  challenges: string[];
  outcome: string[];
  stack: string[];
  links: ExternalLink[];
  /** True when source code is private; the page says so instead of linking. */
  confidential: boolean;
  sources: { kind: SourceKind; note: string }[];
}

export interface Skill {
  name: string;
  evidence: EvidenceId[];
}

export interface SkillGroup {
  id: string;
  label: string;
  skills: Skill[];
}

export interface Recognition {
  kind: "publication" | "milestone" | "education";
  title: string;
  context: string;
  date: string;
  detail: string;
  href?: string;
}
