import type { Role, TimelineEvent } from "./types";

export const roles: Role[] = [
  {
    id: "role-swe",
    title: "Software Engineer",
    organization: "Ethara AI",
    start: "2026-07",
    end: "2026-11",
    summary:
      "Worked on a DevOps-focused project that trained AI agents to solve real-world infrastructure and system problems.",
    points: [
      "Built Docker-based task environments that recreate real-world DevOps problems for agents to solve.",
      "Ran AI agents on these tasks and evaluated how well each one solved the problem end to end.",
      "Recorded each agent's trajectory: every command it ran, the output it received, and the decisions it made.",
      "Wrote automated checks that verify whether each task was actually solved.",
      "Analyzed trajectories to find where and why agents fail, and fed those findings back into task design.",
      "Curated successful trajectories into high-quality training data for the model.",
      "Worked with the engineering team to improve task quality, data quality and the training pipeline.",
    ],
    stack: ["Docker", "Python", "Linux", "Git"],
    projects: ["proving-ground", "task-triad"],
  },
  {
    id: "role-intern",
    title: "LLM Post-Training Intern",
    organization: "Ethara AI",
    start: "2026-01",
    end: "2026-06",
    summary:
      "Data and evaluation work for LLM post-training: preparing code as training data and building the pipelines that benchmark it.",
    points: [
      "Implemented AST-based code stubbing to turn repository codebases into clean, structured training data.",
      "Built automated test-generation workflows to validate code samples and improve data quality.",
      "Developed Dockerized benchmarking workflows so evaluations ran in consistent, reproducible environments.",
      "Built automated evaluation frameworks and deployed parallel evaluation pipelines with engineers, data analysts and technology teams.",
      "Analyzed large-scale datasets and repository codebases to identify performance trends.",
      "Engineered and cleaned raw datasets to prepare them for machine learning.",
    ],
    stack: ["Python", "Docker", "pytest", "Git"],
    projects: ["agent-eval-harness"],
  },
];

/** Chronological, oldest first. */
export const timeline: TimelineEvent[] = [
  {
    date: "2022",
    label: "B.Tech, Computer Science (Data Science)",
    detail: "Noida International University.",
    kind: "education",
  },
  {
    date: "2025-04",
    label: "Published research",
    detail:
      "“Adversarial Machine Learning for Security”, Journal of Scientific and Industrial Advanced Research (JSIAR).",
    kind: "publication",
  },
  {
    date: "2026-01",
    label: "LLM Post-Training Intern, Ethara AI",
    detail: "Training data and evaluation pipelines for LLM post-training.",
    kind: "role",
  },
  {
    date: "2026",
    label: "Graduated",
    detail: "B.Tech in Computer Science (Data Science), CGPA 7.85 / 10.",
    kind: "education",
  },
  {
    date: "2026-07",
    label: "Software Engineer, Ethara AI",
    detail:
      "Converted to full time after a six-month internship. Agent environments, trajectories and verification.",
    kind: "milestone",
  },
];
