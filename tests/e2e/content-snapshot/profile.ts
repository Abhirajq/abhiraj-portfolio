import type { AboutContent, Profile } from "./types";

export const profile: Profile = {
  name: "Abhiraj Govind",
  shortName: "Abhiraj",
  initials: "AG",
  role: "Software Engineer",
  organization: "Ethara AI",
  headline: "Solved means verified.",
  lead:
    "I build Docker-based environments where AI agents work through real DevOps problems, record every command they run, and write the checks that decide whether they actually solved it.",
  summary:
    "Abhiraj Govind is a software engineer building Docker task environments, trajectory pipelines and verifiers for training and evaluating AI agents.",
  email: "abhirajg67@gmail.com",
  links: {
    github: { label: "GitHub", href: "https://github.com/Abhirajq", handle: "Abhirajq" },
    linkedin: {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/abhiraj-govind-574ba3214/",
      handle: "abhiraj-govind",
    },
  },
  resume: {
    href: "/Abhiraj_Govind_Resume.pdf",
    fileName: "Abhiraj_Govind_Resume.pdf",
  },
  contentUpdated: "2026-11-28",
  readout: [
    { label: "Previously", value: "Software Engineer, Ethara AI" },
    { label: "Focus", value: "Agent environments · evaluation · training data" },
    { label: "Published", value: "Adversarial ML for Security, JSIAR 2025" },
  ],
  availability: {
    from: "2026-12",
    roles: ["AI agents & evaluation", "ML / LLM engineering", "DevOps / MLOps"],
    arrangement: "Remote, hybrid or on-site",
  },
};

export const about: AboutContent = {
  statement:
    "An agent saying it fixed the system is not evidence. The system working is.",
  paragraphs: [
    "I'm a software engineer focused on the infrastructure behind training AI agents: the task environments they act in, the record of everything they did, and the checks that decide whether it worked.",
    "I came to this through data science. My degree is in Computer Science with a specialization in Data Science, and my published research looked at adversarial machine learning for security, where the question is always how a model behaves when the input is working against it. That habit of asking what could go wrong carried straight into evaluation work.",
    "I joined Ethara in January 2026 as an LLM post-training intern, turning repository codebases into clean training data with AST-based code stubbing and automated test generation, and running benchmarks in Dockerized, reproducible environments. After six months I converted to a full-time software engineer role on a DevOps-focused agent project, where I worked until November 2026.",
  ],
  principles: [
    {
      title: "Solved means verified",
      body: "Every task ships with an automated check on the final state of the system. What the agent reports about its own work doesn't count.",
      source: "Résumé: automated checks that verify whether each task was actually solved",
    },
    {
      title: "Reproducible or it didn't happen",
      body: "Evaluations run in pinned Docker environments, so a result means the same thing on every run and on every machine.",
      source: "Résumé: Dockerized benchmarking in consistent, reproducible environments",
    },
    {
      title: "Failures are the dataset",
      body: "Trajectories show where and why agents break. Those findings go back into task design, and only the successful runs become training data.",
      source: "Résumé: trajectory analysis and curation",
    },
    {
      title: "Data quality is model quality",
      body: "Training data is only as good as the checks it passed, so test generation and cleaning are part of the pipeline, not a step after it.",
      source: "Résumé: AST-based code stubbing and automated test generation",
    },
  ],
  strengths: [
    {
      title: "Agent environments",
      body: "Docker task environments that recreate real infrastructure and system problems.",
    },
    {
      title: "Evaluation and verification",
      body: "Automated checks, benchmarking workflows and parallel evaluation pipelines.",
    },
    {
      title: "Training data",
      body: "Trajectory curation, AST-based code stubbing, automated test generation, dataset cleaning.",
    },
    {
      title: "Machine learning",
      body: "PyTorch, TensorFlow and scikit-learn, plus published work on adversarial ML.",
    },
  ],
};
