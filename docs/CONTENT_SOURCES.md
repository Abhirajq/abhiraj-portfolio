# Content sources and verification

Every fact on the site lives in `src/content/` and is listed here with its source. Status values:

- **Verified**: checked against a primary source (résumé, public repository code or outputs, or a project README supplied by the owner).
- **Owner-stated**: comes only from the owner (résumé or answers during intake) and can't be independently checked.
- **Confirm**: written from the sources but involves interpretation. The owner should confirm the wording before launch.

## Owner decisions (intake, 2026-11-26)

| Topic | Decision |
| --- | --- |
| Ethara projects | Proving Ground, Task Triad and Agent Eval Harness are featured, described from READMEs supplied by the owner. |
| Project names (2026-11-28) | The Ethara projects appear under descriptive stand-in names, not their internal names. Internal codenames, internal component names and company repository links are left out, and the evaluation harness is no longer linked. |
| Role end (2026-11-28) | The Software Engineer role at Ethara AI ran Jul – Nov 2026. It is written in the past tense, the hero and social card no longer name a current employer, and the structured data has no `worksFor`. The downloadable résumé PDF was updated to match (see below). |
| Résumé PDF (2026-11-29) | Edited in place, in the original font, to match the site. The phone number was deleted from the text, not covered over, and the contact line re-centred. The Ethara role now reads July 2026 – November 2026, with its bullets in the past tense. The unverified figures were removed: the RAG line now says it answers questions using retrieved text and images together, and the audio line says it detects synthetic speech from raw audio clips. The link to the deleted `llm-eval-harness` repository was removed. The rest of the page is unchanged. |
| Availability (2026-11-29) | Open to roles in AI agents & evaluation, ML / LLM engineering and DevOps / MLOps from December 2026, remote, hybrid or on-site. No location is given. It is shown as a badge at the top of the hero (linking to Contact), as the first row of the contact list, in the contact intro and on the home page's social card. From December 2026 the site says "available now" automatically. Set `profile.availability` to `null` to remove every mention. |
| Personal projects | Show Multi-Modal RAG and Audio Deepfake Detection as "Earlier work". Omit the others. |
| Unverified metrics | Omit. The résumé's "+22% retrieval accuracy", "sub-second latency" and "91% accuracy" have no supporting evidence in the public repositories. |
| LLM Evaluation Harness | Omit. `github.com/Abhirajq/llm-eval-harness` returns 404. |
| Contact | Resend-backed form, with email fallback. |
| Public details | Email and CGPA are shown. Phone number and location are not. |
| Photo | None. Typographic design. |
| Publication | Citation only, no link (no public URL found). |

## Ledger

| Claim | Where | Source | Status |
| --- | --- | --- | --- |
| Name, email, LinkedIn, GitHub | profile | Résumé (PDF link annotations) | Verified |
| Software Engineer, Ethara AI, Jul 2026 – Nov 2026, and its 7 responsibilities | experience | Résumé; end date from the owner (2026-11-28) | Owner-stated |
| LLM Post-Training Intern, Jan 2026 – Jun 2026, and its responsibilities | experience | Résumé (the old portfolio said Jan–Jul; the résumé is newer and is used) | Owner-stated |
| Per-role tech stack (Docker, Python, Linux, Git / Python, Docker, pytest, Git) | experience | Mapped from résumé skills to role bullets | **Confirm** |
| Intern-to-FTE conversion after six months | recognition | Résumé | Owner-stated |
| B.Tech CS (Data Science), Noida International University, 2022–2026, CGPA 7.85, coursework | recognition | Résumé | Owner-stated |
| Paper "Adversarial Machine Learning for Security", JSIAR, April 2025 | recognition | Résumé. A web search found no public listing. | Owner-stated |
| Proving Ground: description, approach, architecture, example task, outcome | projects | Proving Ground README supplied by the owner | Verified against README |
| Proving Ground: "my contribution" bullets | projects | Résumé SWE bullets, mapped to Proving Ground (DevOps RL environment) | **Confirm** |
| Proving Ground stack includes Go and Terraform | projects | README: languages in scope, and the `terraform` / `lang:go` bundle keywords | **Confirm** |
| Task Triad: description, approach, architecture | projects | Task Triad README supplied by the owner | Verified against README |
| Task Triad: "my contribution" (worked with the authoring/audit workflow) | projects | Inferred: the résumé doesn't mention Task Triad | **Confirm** |
| Task Triad stack (Python, uv, Git hooks, GitHub Actions, SSH signing) | projects | Task Triad README | Verified against README |
| Agent Eval Harness: description, pipeline, anti-reward-hacking, rubric scoring | projects | Company repository, project README, research notes | Verified |
| Agent Eval Harness: "my contribution" (internship benchmarking work) | projects | Résumé intern bullets. **No commits in the repo are attributable to the owner's known identities.** | **Confirm** |
| Multi-Modal RAG: pipeline, stack, "adapted from LlamaIndex example" | projects | Notebook code and stored outputs | Verified |
| Audio Deepfake: features, models, "evaluation cells not run" | projects | Notebook code | Verified |
| Skills list | skills | Résumé, plus tools verified in project code (LlamaIndex, Qdrant, CLIP) | Verified / Owner-stated |
| Skill → evidence mapping | skills | Each mapping points to a project or role whose source mentions that skill | Verified; résumé-only skills are labeled as such |
| About: principles and narrative wording | profile | Written from résumé bullets (each principle cites its bullet) | **Confirm** (voice) |
| "Anatomy of a task" figure labels (environment / rollout / verifier) | copy (`objects.anatomy`) | Résumé SWE bullets: Docker task environments; recorded trajectories; automated checks | Verified against résumé |
| Publication seal text (venue, date) | derived from recognition | Résumé | Owner-stated |

## Deliberately excluded

- Internal infrastructure found in research: account IDs, registry paths, internal hostnames, subscription login proxies, client names, internal rank/governance terminology, and colleagues' names.
- Links to private repositories (Proving Ground, Task Triad). The pages say "Private repository" instead.
- Images from the RAG notebook (third-party Tesla and Wikimedia photos).
- Repos rated "Omit" in research: ATS_Resume_Analyzer (not selected by the owner), Movie-Rating-Prediction, Agentic-workflow-Using-LangGraph, edumorph, a team project, forage fork, empty repos.

## Owner follow-ups

Issues found during research that sit outside this site (repository hygiene, résumé corrections) are tracked privately in `docs/research/OWNER_NOTES.md`, which is git-ignored.
