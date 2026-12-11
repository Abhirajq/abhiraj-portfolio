export const workflowFigures = {
  "proving-ground": {
    title: "Who checks the final state?",
    caption: "The agent works inside a pinned environment. Once the run ends, a separate verifier inspects the resulting system.",
    labels: ["Agent rollout", "Final state", "Isolated verifier"],
    replay: [
      { title: "The build is green", detail: "The Go release pipeline reports success. Its own verify command finds a roster at every base, yet a duty credit appears in the wrong period." },
      { title: "Compare the records", detail: "Trace the credit from the register to the roster each base holds at period close. A roster can exist and still assign the credit to the wrong period." },
      { title: "Check the final state", detail: "After the rollout, the isolated verifier checks the resulting state. A change that only clears the log notice leaves the roster discrepancy in place." },
    ],
  },
  "task-triad": {
    title: "Two views of one memory",
    caption: "Memory gives the author and auditor separate instructions. The auditor inspects the sealed task without seeing the author’s difficulty targets.",
    labels: ["Memory", "Author", "Auditor"],
    perspectives: [
      { title: "Build the task", detail: "The author receives the task brief and difficulty targets from memory, proves the task against a reference solution, and seals the bundle for inspection." },
      { title: "Inspect the sealed bundle", detail: "The auditor receives the sealed task and audit criteria. Memory withholds the author’s difficulty targets so the auditor can independently check the evidence and record defects." },
    ],
  },
  "agent-eval-harness": {
    title: "From issue to verified bundle",
    caption: "A repository issue runs in parallel containers. Hidden tests check the patches, and rubric scoring turns verified trajectories into delivery bundles.",
    labels: ["Issue", "Parallel runs", "Tests + rubric", "Bundle"],
  },
} as const;
