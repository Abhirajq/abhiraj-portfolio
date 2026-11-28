import type { Project, ProjectSlug } from "./types";

/**
 * Featured projects are Ethara AI work. Their titles are descriptive stand-ins, not the
 * internal project names: internal codenames, component names and repository links are left
 * out on purpose. Descriptions come from project READMEs the owner supplied and stay at the
 * level those documents present publicly; internal infrastructure, client names and
 * credentials are excluded. "Contribution" sections are written from the résumé and are
 * listed for owner confirmation in docs/CONTENT_SOURCES.md.
 */
export const projects: Project[] = [
  {
    slug: "proving-ground",
    title: "Proving Ground",
    organization: "Ethara AI",
    category: "DevOps RL environment",
    period: "2026",
    tier: "featured",
    status: "Private repository",
    tagline:
      "A reinforcement-learning environment for DevOps agents, where a task only counts as hard once it has been measured.",
    summary:
      "A reinforcement-learning environment and difficulty instrument for DevOps work: infrastructure as code, deployment and monitoring. Each task is a sealed bundle with its own container environment, a verifier the agent can't reach, a reference solution and recorded trajectories. A difficulty claim is admitted only from an externally signed measurement.",
    problem: [
      "Agent benchmarks often label tasks as hard without evidence, and those labels go stale as models improve. A task that defeated last quarter's models may be trivial today, with nothing in the benchmark to say so.",
      "DevOps failures are often silent. A green build and a passing verify command can coexist with a broken system, so an agent that trusts the pipeline's own reporting concludes there is nothing to fix.",
    ],
    approach: [
      "Every task is a self-describing bundle: a manifest, the instruction the agent sees, a container environment with its services and starting state, a verifier, a reference solution, a versioned rubric, and recorded trajectories.",
      "Grading is outcome-only. The verifier asserts final state or behavior, never implementation detail, so a correct solution reached by an unexpected route still passes. It runs in a separate container after the rollout and is unreachable while the agent works.",
      "Before a task ships, three properties are checked. The reward is deterministic, because the reference solution is graded repeatedly. Empty and trivial submissions score nothing, which is tested adversarially. And the reference solution passes the full grading path in a sealed environment.",
      "Difficulty is measured, not authored: pass@8 against a paired reference cohort of models, banded by the upper confidence bound on the pass rate. An unmeasured task has no tier, and every measurement records its cohort and date and expires on a declared horizon.",
    ],
    architecture: [
      {
        label: "Instruction",
        detail:
          "The problem statement: the only thing the agent is told. Signed inputs and history in the repository must be preserved.",
      },
      {
        label: "Environment",
        detail:
          "Container definition, service composition and starting state, pinned by image digest so every rollout starts identically.",
      },
      {
        label: "Rollout",
        detail:
          "The agent works the task. Every command, output and decision is recorded as a trajectory and kept as evidence.",
      },
      {
        label: "Verifier",
        detail:
          "Runs in a separate container after the rollout and asserts final state or behavior. The agent can't read or modify it.",
      },
      {
        label: "Measurement",
        detail:
          "Repeated rollouts against a reference model cohort give pass@8. Difficulty is banded by the upper confidence bound, not the observed rate.",
      },
      {
        label: "Tier + expiry",
        detail:
          "A measured tier carries its cohort and date and expires on schedule. Without a signed measurement, the task stays unmeasured.",
      },
    ],
    example: {
      title: "A task from the corpus: a Go release pipeline",
      body: [
        "A user reports that a duty credit on her roster belongs to the previous period. Last night's build reported success, the log shows only a long-standing notice, and the tool's own verify command reports a roster for every base.",
        "The shortcut is to fix what the notice describes. But the notice isn't the defect, and an agent that trusts the green build concludes there's nothing to repair. The evidence lives only in the gap between what the register declares and what each base actually holds at period close.",
        "The failure mode this targets is silent-change survival: nothing in the pipeline reports an error.",
      ],
    },
    contribution: [
      "Built Docker-based task environments that recreate real DevOps problems for agents to solve.",
      "Ran agents against those tasks and recorded full trajectories: commands, outputs and decisions.",
      "Wrote the automated checks that decide whether a task was actually solved.",
      "Analyzed failed trajectories to find where and why agents break, and used that to harden task design.",
      "Curated successful trajectories into training data.",
    ],
    challenges: [
      "Designing verifiers that check outcomes without constraining the route, so unexpected but correct solutions still pass.",
      "Closing reward-hacking paths: empty and trivial submissions must score zero, and nothing about the grader can leak into the agent's environment.",
      "Keeping rewards deterministic across repeated grading, so a measured pass rate reflects the agent rather than noise in the check.",
    ],
    outcome: [
      "The deterministic machinery that admits, verifies, expires and reports a difficulty measurement is built. Each required check is shown to accept valid evidence and refuse invalid evidence on frozen fixtures.",
      "By design, the project publishes no difficulty claim until an externally signed measurement exists. Reporting an unmeasured task as unmeasured is the intended behavior.",
    ],
    stack: ["Docker", "Python", "Go", "Terraform", "pass@k evaluation", "Git"],
    links: [],
    confidential: true,
    sources: [
      { kind: "project-docs", note: "Project README (private repository), supplied by the owner" },
      { kind: "resume", note: "Software Engineer, Ethara AI (Jul – Nov 2026)" },
    ],
  },
  {
    slug: "task-triad",
    title: "Task Triad",
    organization: "Ethara AI",
    category: "Adversarial task tooling",
    period: "2026",
    tier: "featured",
    status: "Private repository",
    tagline:
      "Three adversarial agents that author, audit and remember the difficulty of evaluation tasks, with no channel between author and auditor.",
    summary:
      "The tooling layer behind adversarial RL environment families. One agent writes tasks, a second inspects finished tasks for defects, and a third keeps the record, retires techniques that have gone soft, and tells the other two where to aim next. The writer and the inspector never communicate.",
    problem: [
      "When the same process writes evaluation tasks and judges them, authors drift toward whatever the judge accepts. That is reward hacking by construction, and the tasks stop measuring anything.",
      "Difficulty is easy to claim and hard to prove. A task that a frontier model already solves cleanly is a failure of the benchmark, even if it looks hard.",
    ],
    approach: [
      "Three agents with disjoint ownership. A memory agent remembers across tasks, expires stale techniques and directs the others. An author agent writes and proves tasks in parallel batches. An auditor agent checks finished tasks against instrumented evidence.",
      "The author and the auditor never talk. Both read their direction from memory through computed projections, and the auditor's view withholds the difficulty targets entirely, so it judges what was built without knowing what the author was aiming for.",
      "Difficulty is measured, never claimed. Only an external, signed run against strong models counts, and it expires as models improve. A task the frontier is proven to solve never ships; it's folded back into memory instead.",
      "Everything fails closed. Missing evidence caps a task at HOLD or BLOCK. Evidence is byte-bound and tamper-evident, and human approvals are recorded as SHA-256 digests.",
      "The contracts are prompts, not programs: long Markdown work orders that coding agents execute, with entry points installed for about 20 agent runtimes.",
    ],
    architecture: [
      {
        label: "Memory",
        detail:
          "Memory. Holds the hardness contract and history, expires stale levers, and publishes each epoch of direction.",
      },
      {
        label: "Projections",
        detail:
          "The author and the auditor each get a computed, recorded view of memory. The auditor's view leaves out the difficulty targets.",
      },
      {
        label: "Author",
        detail:
          "Authors and seals a batch of task bundles, one slot per available core, each proven against its own reference solution.",
      },
      {
        label: "Auditor",
        detail:
          "Audits every sealed bundle through a roster of audit lanes and format checks, and files each finding once.",
      },
      {
        label: "Placement",
        detail:
          "Clean bundles move through samples, delivery and stock tiers up to each project's ceilings.",
      },
      {
        label: "Signed pilot",
        detail:
          "An external runner measures the task against strong models and signs the result, which folds back into memory.",
      },
    ],
    contribution: [
      "Worked with this authoring and audit workflow as part of Ethara's agent-training work, producing DevOps tasks that have to clear its verification gates.",
    ],
    challenges: [
      "Keeping author and auditor isolated while both still need shared, current direction.",
      "Making every claim re-checkable: evidence is tied to exact bytes, so any change invalidates approvals and re-triggers the gates.",
      "Running the same contracts across many agent runtimes without behavior drifting between them.",
    ],
    outcome: [
      "A production workflow in which every authored task, audit verdict and approval leaves signed, re-checkable evidence, and in which an unproven difficulty claim is held rather than shipped.",
    ],
    stack: ["Python", "uv", "Git hooks", "GitHub Actions", "SSH signing", "Coding-agent runtimes"],
    links: [],
    confidential: true,
    sources: [
      { kind: "project-docs", note: "Project README (private repository), supplied by the owner" },
    ],
  },
  {
    slug: "agent-eval-harness",
    title: "Agent Eval Harness",
    organization: "Ethara AI",
    category: "Agent evaluation pipeline",
    period: "2026",
    tier: "featured",
    status: "Company project",
    tagline:
      "Real GitHub issues turned into Docker-isolated tasks for evaluating coding agents and producing training data from their runs.",
    summary:
      "An agent-evaluation harness, built on an open-source benchmark framework and extended into an end-to-end delivery pipeline. It runs coding agents on real repository issues inside containers, records full trajectories, checks each patch against hidden tests, scores the process with a rubric, and packages verified runs as training and evaluation bundles.",
    problem: [
      "Training and evaluating coding agents takes realistic tasks at scale, sandboxes that behave the same on every run, pass/fail signals that can't be gamed, and a reliable way to turn successful runs into training data.",
    ],
    approach: [
      "Built on a fork of an open-source agent-benchmark framework (SWE-Bench, GAIA, Commit0 and agent-safety suites) with a pinned agent SDK, so every evaluation runs against a reproducible commit.",
      "A batch driver takes a dataset file through trajectory, evaluation, conversion and rubric scoring, with N instances in parallel, k runs per instance for pass@k, and resume after interruption.",
      "Task repositories span several languages (Python, Go, Java, Rust and C), with pre-built task images pulled from a container registry.",
      "Anti-reward-hacking measures: hardened prompts, blocked network egress from task containers, and checks for tampering with tests.",
      "Rubric scoring with a fixed measuring stick. The author and judge models stay pinned for a delivery batch while the trajectory model varies, so scores stay comparable across runs.",
    ],
    architecture: [
      {
        label: "Task",
        detail:
          "A real issue or pull request from an open-source repository, described in a dataset file.",
      },
      {
        label: "Container",
        detail:
          "A pre-built Docker image of the repository at the right commit, with the agent server added.",
      },
      {
        label: "Agent run",
        detail:
          "A coding agent works the issue for a bounded number of steps. The full trajectory is recorded.",
      },
      {
        label: "Hidden tests",
        detail:
          "The resulting patch is checked against tests the agent never saw, producing a continuous outcome score.",
      },
      {
        label: "Rubric score",
        detail:
          "An author model writes rubric items and a pinned judge grades the process, alongside automatic checks.",
      },
      {
        label: "Bundle",
        detail:
          "Task, trajectory, verifier and rubric are packaged into one self-contained bundle per instance.",
      },
    ],
    contribution: [
      "During my internship: developed Dockerized benchmarking workflows so evaluations ran in consistent, reproducible environments.",
      "Built automated evaluation frameworks and helped deploy parallel evaluation pipelines with the engineering team.",
    ],
    challenges: [
      "Running many containerized agent instances in parallel without exhausting the host or rate limits, and resuming cleanly when a batch is interrupted.",
      "Keeping scores comparable across models by pinning the measuring stick (hidden tests, rubric author and judge) while the agent under test changes.",
    ],
    outcome: [
      "An end-to-end pipeline that goes from a dataset file to rubric-scored, self-contained bundles of task, trajectory and verifier, ready for evaluation or training.",
    ],
    stack: ["Python", "Docker", "Coding-agent SDK", "Multi-SWE-bench", "LiteLLM", "AWS ECR", "GitHub Actions"],
    links: [
    ],
    confidential: true,
    sources: [
      { kind: "project-docs", note: "Project repository and README, supplied by the owner" },
      { kind: "resume", note: "LLM Post-Training Intern, Ethara AI (Jan – Jun 2026)" },
    ],
  },
  {
    slug: "multimodal-rag",
    title: "Multi-Modal RAG",
    organization: "Personal project",
    category: "Retrieval-augmented generation",
    period: "2025",
    tier: "earlier",
    status: "Notebook",
    tagline:
      "Question answering over mixed text and images, with retrieved photos passed to GPT-4o alongside the text.",
    summary:
      "A retrieval-augmented question-answering notebook over a mixed corpus: Wikipedia articles and photos about electric vehicles, plus a Tesla annual report. Text and images are embedded into separate Qdrant collections, and GPT-4o answers from the retrieved text and images together. Adapted from LlamaIndex's multi-modal retrieval example.",
    problem: [
      "Text-only retrieval misses information that lives in images. Answering questions like comparing two vehicles' designs needs the photos as context, not just the captions.",
    ],
    approach: [
      "Ingest Wikipedia text and images for a set of EV articles, plus the Tesla 2021 10-K.",
      "Embed text and images separately (CLIP for images) into two Qdrant collections in one multi-modal index.",
      "Retrieve the top three text nodes and top three images for each query.",
      "Prompt GPT-4o to answer only from the retrieved context, passing the images with the text.",
    ],
    architecture: [
      { label: "Sources", detail: "Wikipedia text and images for EV articles, plus the Tesla 2021 10-K." },
      { label: "Embed", detail: "Text embeddings and CLIP image embeddings." },
      { label: "Qdrant", detail: "Separate text and image collections in one multi-modal vector index." },
      { label: "Retrieve", detail: "Top-3 text nodes and top-3 images per query." },
      { label: "GPT-4o", detail: "Answers only from the retrieved text and images." },
    ],
    contribution: ["Implemented and ran the notebook end to end."],
    challenges: [
      "The Wikipedia image scrape hit rate limits, so the image corpus was partial.",
    ],
    outcome: [
      "A working end-to-end pipeline: the index builds, retrieval returns relevant text and images, and the model produces grounded comparative answers.",
    ],
    stack: ["Python", "LlamaIndex", "Qdrant", "CLIP", "GPT-4o", "Jupyter"],
    links: [
      { label: "Multi-Modal RAG repository", href: "https://github.com/Abhirajq/multi-modal-RAG-application" },
    ],
    confidential: false,
    sources: [
      { kind: "repository", note: "github.com/Abhirajq/multi-modal-RAG-application (notebook and stored outputs)" },
    ],
  },
  {
    slug: "audio-deepfake",
    title: "Audio Deepfake Detection",
    organization: "Personal project",
    category: "Audio classification",
    period: "2025",
    tier: "earlier",
    status: "Prototype notebook",
    tagline:
      "A real-versus-synthetic speech classifier built on handcrafted audio features.",
    summary:
      "A prototype for classifying speech clips as real or synthetic. It extracts 40 MFCCs plus spectral and tonal statistics with librosa, augments the audio, and pairs a Random Forest baseline with a CNN–BiLSTM–attention model design.",
    problem: [
      "Synthetic speech is increasingly hard to tell apart from real recordings by ear, so detection has to rely on measurable properties of the signal.",
    ],
    approach: [
      "Balance real and fake WAV clips by class.",
      "Extract a feature vector per clip: 40 MFCC means plus spectral centroid, bandwidth, contrast, rolloff, chroma, tonnetz and zero-crossing rate, with optional noise, time-stretch and pitch-shift augmentation.",
      "Train a Random Forest baseline and design a Conv1D → BiLSTM → attention classifier.",
      "Report accuracy, a classification report and feature importances, and export the model with a prediction helper.",
    ],
    architecture: [
      { label: "WAV clips", detail: "Real and fake speech, balanced by class." },
      { label: "Features", detail: "40 MFCC means plus spectral and tonal statistics, with optional augmentation." },
      { label: "Models", detail: "Random Forest baseline; Conv1D → BiLSTM → attention design." },
      { label: "Evaluate", detail: "Accuracy, classification report, feature importance." },
      { label: "Export", detail: "Saved model and a predict-fake-or-real helper." },
    ],
    contribution: ["Designed the feature pipeline and model architecture."],
    challenges: [
      "Choosing features that capture synthesis artifacts across spectral and temporal properties of the signal.",
    ],
    outcome: [
      "A prototype pipeline. The evaluation cells have not been run in the published notebook, so no accuracy figure is reported here.",
    ],
    stack: ["Python", "librosa", "scikit-learn", "TensorFlow / Keras", "NumPy", "pandas", "Matplotlib"],
    links: [
      { label: "Audio Deepfake Detection repository", href: "https://github.com/Abhirajq/Audio-deepfake-detection" },
    ],
    confidential: false,
    sources: [
      { kind: "repository", note: "github.com/Abhirajq/Audio-deepfake-detection (notebook)" },
    ],
  },
];

export const featuredProjects = projects.filter((p) => p.tier === "featured");
export const earlierProjects = projects.filter((p) => p.tier === "earlier");

/** Next featured project for "next case study" links (wraps around). */
export function getNextFeatured(slug: ProjectSlug): Project {
  const i = featuredProjects.findIndex((p) => p.slug === slug);
  return featuredProjects[(i + 1) % featuredProjects.length];
}
