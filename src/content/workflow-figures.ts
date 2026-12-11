export const workflowFigures = {
  "proving-ground": {
    title: "Who checks the final state?",
    caption: "The agent works inside a pinned environment. Once the run ends, a separate verifier inspects the resulting system.",
    labels: ["Agent rollout", "Final state", "Isolated verifier"],
  },
  "task-triad": {
    title: "Two views of one memory",
    caption: "Memory gives the author and auditor separate instructions. The auditor inspects the sealed task without seeing the author’s difficulty targets.",
    labels: ["Memory", "Author", "Auditor"],
  },
  "agent-eval-harness": {
    title: "From issue to verified bundle",
    caption: "A repository issue runs in parallel containers. Hidden tests check the patches, and rubric scoring turns verified trajectories into delivery bundles.",
    labels: ["Issue", "Parallel runs", "Tests + rubric", "Bundle"],
  },
} as const;
