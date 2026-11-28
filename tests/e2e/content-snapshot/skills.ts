import type { EvidenceId, SkillGroup } from "./types";

/**
 * Skills from the résumé, plus tools verified in project code.
 * `evidence` lists only sources where the skill is actually used.
 * A skill whose only evidence is "resume" is shown as such: listed, not yet demonstrated here.
 */
export const skillGroups: SkillGroup[] = [
  {
    id: "languages",
    label: "Languages",
    skills: [
      { name: "Python", evidence: ["proving-ground", "task-triad", "agent-eval-harness", "multimodal-rag", "audio-deepfake", "role-swe", "role-intern"] },
      { name: "SQL", evidence: ["education", "resume"] },
      { name: "C++", evidence: ["resume"] },
    ],
  },
  {
    id: "ml",
    label: "Machine learning & AI",
    skills: [
      { name: "LLMs", evidence: ["proving-ground", "task-triad", "agent-eval-harness", "multimodal-rag", "role-intern"] },
      { name: "Model evaluation", evidence: ["proving-ground", "agent-eval-harness", "role-swe", "role-intern"] },
      { name: "RAG", evidence: ["multimodal-rag"] },
      { name: "TensorFlow / Keras", evidence: ["audio-deepfake", "resume"] },
      { name: "scikit-learn", evidence: ["audio-deepfake", "resume"] },
      { name: "PyTorch", evidence: ["resume"] },
      { name: "Deep learning (CNN, LSTM)", evidence: ["audio-deepfake", "resume"] },
      { name: "Feature engineering", evidence: ["audio-deepfake", "resume"] },
      { name: "LlamaIndex · Qdrant · CLIP", evidence: ["multimodal-rag"] },
    ],
  },
  {
    id: "data",
    label: "Data",
    skills: [
      { name: "Data cleaning & preprocessing", evidence: ["role-intern", "audio-deepfake"] },
      { name: "Training-data curation", evidence: ["proving-ground", "agent-eval-harness", "role-swe"] },
      { name: "ETL pipelines", evidence: ["role-intern", "resume"] },
      { name: "Pandas · NumPy", evidence: ["audio-deepfake", "resume"] },
      { name: "Matplotlib", evidence: ["audio-deepfake", "resume"] },
    ],
  },
  {
    id: "testing-devops",
    label: "Testing & DevOps",
    skills: [
      { name: "Docker", evidence: ["proving-ground", "agent-eval-harness", "role-swe", "role-intern"] },
      { name: "Automated verification", evidence: ["proving-ground", "task-triad", "agent-eval-harness", "role-swe"] },
      { name: "Automated test generation", evidence: ["role-intern"] },
      { name: "Unit & functional testing", evidence: ["agent-eval-harness", "role-intern", "resume"] },
      { name: "pytest", evidence: ["role-intern", "resume"] },
      { name: "Git", evidence: ["task-triad", "role-swe", "role-intern"] },
      { name: "CI/CD", evidence: ["task-triad", "agent-eval-harness", "resume"] },
      { name: "Linux", evidence: ["role-swe", "resume"] },
    ],
  },
  {
    id: "web-cloud",
    label: "Web & cloud",
    skills: [
      { name: "REST APIs", evidence: ["resume"] },
      { name: "Flask", evidence: ["resume"] },
      { name: "Django", evidence: ["resume"] },
      { name: "AWS", evidence: ["agent-eval-harness", "resume"] },
      { name: "Azure", evidence: ["resume"] },
    ],
  },
];

/** Column order and labels for the evidence matrix. */
export const evidenceSources: { id: EvidenceId; label: string; short: string; href: string }[] = [
  { id: "proving-ground", label: "Proving Ground", short: "PRV", href: "/work/proving-ground" },
  { id: "task-triad", label: "Task Triad", short: "TRD", href: "/work/task-triad" },
  { id: "agent-eval-harness", label: "Agent Eval Harness", short: "EVH", href: "/work/agent-eval-harness" },
  { id: "multimodal-rag", label: "Multi-Modal RAG", short: "RAG", href: "/#earlier-work" },
  { id: "audio-deepfake", label: "Audio Deepfake Detection", short: "AUD", href: "/#earlier-work" },
  { id: "role-swe", label: "Software Engineer, Ethara AI", short: "SWE", href: "/#experience" },
  { id: "role-intern", label: "LLM Post-Training Intern, Ethara AI", short: "INT", href: "/#experience" },
  { id: "education", label: "B.Tech coursework", short: "EDU", href: "/#recognition" },
  { id: "resume", label: "Listed on résumé", short: "CV", href: "/Abhiraj_Govind_Resume.pdf" },
];
