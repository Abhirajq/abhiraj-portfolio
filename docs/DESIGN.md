# Design system

Owner: Creative Director. Tokens are implemented in `src/app/globals.css` (`@theme`). If this file and the CSS disagree, fix one of them.

## Direction: instrument-grade editorial

The work being shown is evaluation infrastructure: environments, trajectories, verifiers. The visual language borrows from measurement instruments and lab reports, set with editorial typography:

- **Huge, width-shifting type.** Archivo's `wdth` axis (62–125) is the signature. Headlines are set condensed and heavy, and key words open up to the expanded width. Hover states animate width, not color.
- **Hairlines and annotations.** 1px rules, monospace metadata in the margins (`§02`, `src: résumé`, `2026–`), like a figure in a paper.
- **One signal color.** Amber, used for state (active, selected, the passing trajectory, primary action). Everything else is ink and paper.
- **Evidence as UI.** Sources sit beside claims. Skills are a matrix of skill × evidence, not progress bars.

Things we never do: gradient blobs, glassmorphism cards, purple-to-blue gradients, stock imagery, emoji bullets, percentage skill bars, fake terminal typing as the main content.

## Color

| Token | Value | Use | Contrast on `ink` |
| --- | --- | --- | --- |
| `ink` | `#0c0c0b` | page background | — |
| `ink-2` | `#121210` | raised surfaces | — |
| `ink-3` | `#1a1a17` | hover / selected surface | — |
| `line` | `#2a2a26` | hairlines | decorative |
| `line-strong` | `#3d3d37` | emphasized rules, inactive matrix dots | decorative (3:1 not required) |
| `paper` | `#edece6` | primary text | 16.6:1 |
| `mute` | `#a09f97` | secondary text | 7.6:1 |
| `faint` | `#85847c` | tertiary text, metadata | 5.2:1 (5.0:1 on `ink-2`) |
| `signal` | `#ffae2b` | accent, focus ring, primary CTA | 10.6:1 |
| `pass` | `#6ee7a8` | verified / passing states in visualizations | 12.9:1 |
| `fail` | `#ff6b5b` | failing states in visualizations, form errors | 6.6:1 |

Text on `signal` backgrounds uses `ink` (10.6:1).

## Typography

| Role | Family | Settings | Size |
| --- | --- | --- | --- |
| Display | Archivo | `wght` 750–850, `wdth` 62–75 (condensed) with expanded accents up to 125 | `clamp(3.25rem, 10.5vw, 10.5rem)`, leading 0.88, tracking −0.025em |
| H2 (section) | Archivo | `wght` 700, `wdth` 72 | `clamp(2.5rem, 6vw, 5.5rem)`, leading 0.95 |
| H3 | Archivo | `wght` 650, `wdth` 85 | `clamp(1.5rem, 2.6vw, 2.25rem)` |
| Lead | Archivo | `wght` 400, `wdth` 100 | `clamp(1.125rem, 1.5vw, 1.375rem)`, leading 1.5 |
| Body | Archivo | `wght` 400, `wdth` 100 | 1.0625rem, leading 1.65, measure ≤ 68ch |
| Label | JetBrains Mono | `wght` 500, uppercase, tracking 0.08em | 0.75rem |
| Data | JetBrains Mono | `wght` 400, tabular numbers | 0.8125–0.875rem |

## Space and grid

- Container: max 1440px, inline padding `clamp(1rem, 4vw, 3rem)` (16px minimum gutter on phones).
- 12-column grid, gap `clamp(1rem, 2vw, 2rem)`. Layouts are asymmetric: content usually starts at column 3 or 4 with labels in the left margin.
- Section rhythm: `padding-block: clamp(6rem, 14vw, 12rem)`.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | reveals, entrances |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | state changes |
| `--ease-spring` | CSS `linear()` approximation of a damped spring | magnetic return, button press |
| `--dur-1` | 150ms | hover, press |
| `--dur-2` | 300ms | UI state |
| `--dur-3` | 700ms | scroll reveals |
| `--dur-4` | 1100ms | hero entrance |

Rules:

1. Motion explains something: arrival, hierarchy, continuity between pages, or state. Decorative loops are limited to the hero canvas, which pauses off-screen and when the tab is hidden.
2. Only `transform`, `opacity`, `clip-path` and font variation axes are animated. No layout-triggering properties.
3. Under `prefers-reduced-motion: reduce`, content appears in its final state, the canvas draws one static frame, and the cursor follower and magnetic effects are off. View transitions are disabled.
4. Nothing interactive waits on an animation. Links and buttons work during entrances.

## Signature interactions

- **Trajectory field (hero).** Simulated agent episodes grow step by step across a lattice from a start node toward a goal. Most stall and are marked ×; a few reach the goal and light up amber. A readout counts episodes and passes. It is labeled as a simulation. Hovering a trajectory shows its step log, and Escape dismisses it. The canvas starts once the headline has landed, runs at most three times, and has Pause and Re-run controls (WCAG 2.2.2). Below 64rem it sits in its own band under the calls to action, never behind text.
- **Width-shifting titles.** Project titles expand along the `wdth` axis on hover and focus.
- **Shared-element transition.** A project title on the home page morphs into the case study header (React `<ViewTransition>`).
- **Architecture flow.** Each case study draws the system as a sequence of nodes. Selecting a node shows what happens at that stage. A packet travels the path.
- **Evidence matrix.** Skills × sources (projects, roles, education, résumé). Hovering a row or column highlights it; selecting a skill lists where it was used.
- **Cursor follower.** A ring that trails the native cursor (which stays visible). It grows over interactive elements and shows a label over project rows. Fine pointers only.
- **Magnetic CTAs.** Primary buttons drift toward the pointer within a small radius and spring back.

## Visual objects

Each object depicts something from the work it sits beside; none is generic decoration. All are hand-built SVG with CSS (`src/components/objects/`, styles in `src/styles/objects.css`). They are decorative and `aria-hidden` (the anatomy figure has a caption with an sr-only summary). Their text never fails contrast checks: SVG text uses the `faint`/`mute` tokens, and the tape words are CSS generated content. Nothing loops while idle, and every object shows its finished state without scroll-timeline support or under reduced motion.

| Object | Where | What it shows | Motion |
| --- | --- | --- | --- |
| Task anatomy (Fig. 01) | About, under the statement | Isometric exploded drawing: environment (containers), rollout (a passing and a failing trajectory), verifier (a check). The labels restate résumé bullets. | The layers separate and the trajectory draws itself as the figure scrolls in (scroll-driven). |
| Project emblem | Case-study hero (large, behind the text), next-case block | A dial generated from the project's architecture: one node per pipeline stage, the pipeline path, an amber "pass" node and arc. Node radii and cross-chords come from a hash of the slug, so each project gets a distinct, stable silhouette. | The path draws once on load (finite); the tick ring turns with scroll. |
| Measuring tape | Between About and Work | A ruler band with tick marks and the site's vocabulary (environments, trajectories, verifiers, pass@k…). | Slides sideways with scroll. |
| Publication seal | Recognition, beside the citation | Venue and date set on a ring around a check mark. | The ring turns with scroll. |
| Signal scope | Contact, beside "Let's talk." | An oscilloscope with a graticule and a trace; the readout shows Listening or Receiving. | A short intro sweep the first time it is seen. It reacts while someone types in the form, then settles and stops. |

## Section map (home)

| § | Section | Layout idea |
| --- | --- | --- |
| 00 | Hero | Headline left on columns 1–9, trajectory canvas behind and to the right, readout strip at the bottom. |
| 01 | About | Pull statement (columns 1–6) beside the narrative (columns 7–12); four numbered principles below as a ruled list. |
| 02 | Work | Three featured projects as large editorial rows with index, width-shifting title, meta and tags; the cursor preview shows a mini architecture. "Earlier work" as compact expandable rows. |
| 03 | Experience | Vertical timeline with a scroll-linked progress rule; roles are numbered steps (action → result). |
| 04 | Skills | Evidence matrix (desktop), grouped lists with evidence chips (mobile). |
| 05 | Recognition | Publication, conversion milestone, education. |
| 06 | Contact | Large statement, direct links, form. |
