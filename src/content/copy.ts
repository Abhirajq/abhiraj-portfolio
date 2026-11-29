import { profile } from "./profile";
import { earlierProjects, featuredProjects } from "./projects";
import { roles } from "./experience";

/**
 * Section copy that states facts. Counts are derived from the data so the prose can't drift
 * from what the page shows (tests/unit/content.test.ts checks the invariants these rely on).
 * Pure interface labels ("Show all", "Next case study") stay in components.
 */

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** 3 → "Three". Falls back to digits above ten. */
export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** "a, b and c" */
const listJoin = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

export const sectionCopy = {
  about: {
    index: "01",
    label: "About",
    heading: ["Evidence over", "assertion."],
  },
  work: {
    index: "02",
    label: "Work",
    heading: ["Systems that", "check the work."],
    intro: `${numberWord(featuredProjects.length)} ${plural(featuredProjects.length, "project", "projects")} from ${profile.organization}, where I worked on the environments, pipelines and checks used to train and evaluate AI agents. Each one opens into a case study.`,
    earlierLabel: "Earlier work",
    earlierIntro: `${numberWord(earlierProjects.length)} personal ${plural(earlierProjects.length, "project", "projects")} from before ${profile.organization}, described from the code as it stands in each repository.`,
  },
  experience: {
    index: "03",
    label: "Experience",
    heading: ["The run", "so far."],
    intro: `${numberWord(roles.length)} ${plural(roles.length, "role", "roles")} at ${profile.organization}: first preparing code as training data and building the pipelines that benchmark it, then building the environments agents are trained in.`,
    milestonesIntro: "From the first year of the degree to the most recent role.",
  },
  skills: {
    index: "04",
    label: "Skills",
    heading: ["Skills, with", "receipts."],
    intro:
      "Each dot marks a place a skill was actually used: a project, a role or coursework. A hollow ring means it’s on my résumé, but nothing on this site demonstrates it yet.",
  },
  recognition: {
    index: "05",
    label: "Recognition",
    heading: ["On the", "record."],
  },
  contact: {
    index: "06",
    label: "Contact",
    lead: profile.availability
      ? `I’m open to new roles in ${listJoin(profile.availability.roles)}: ${profile.availability.arrangement.toLowerCase()}. Conversations about agent environments and evaluation infrastructure are welcome too.`
      : "Conversations about agent environments, evaluation infrastructure and ML engineering are welcome.",
  },
  footer: {
    statement: "Every claim on this site links back to its source.",
    colophon: "Set in Archivo and JetBrains Mono. Built with Next.js.",
  },
  caseStudy: {
    sourcesIntro: "Every statement on this page traces to one of these sources.",
    privateSource: "Source code isn’t linked here. This is company work: the write-up is based on the project’s own documentation, with internal names left out.",
  },
  /** Illustration copy. Each label restates a résumé bullet (SWE role at Ethara AI). */
  objects: {
    anatomy: {
      title: "Anatomy of a task",
      summary:
        "A task as three layers: the environment the agent works in, the recorded rollout of everything it did, and the verifier that checks the final state.",
      layers: [
        { index: "01", name: "Environment", note: "Docker containers, services, starting state" },
        { index: "02", name: "Rollout", note: "Every command, output and decision recorded" },
        { index: "03", name: "Verifier", note: "Automated checks on the final state" },
      ],
    },
    tape: ["Environments", "Trajectories", "Verifiers", "pass@k", "Training data", "Reproducible", "Docker", "Evaluation"],
  },
} as const;
