# Accessibility & SEO audit

| | |
| --- | --- |
| Date | 2026-11-26 |
| Auditor | Independent SEO & Accessibility agent (did not write the code) |
| Target | Production server already running at `http://localhost:3100`, built from HEAD `2df605c` (`.next/BUILD_ID` `G15ccY97AvOe46pTGx_uH`, 18:58) |
| Standard | WCAG 2.2 AA + technical SEO |
| Pages | `/`, `/work/proving-ground`, `/work/task-triad`, `/work/agent-eval-harness`, `/work/does-not-exist` (404) |
| Tooling | Playwright 1.65.1 (Chromium 159), axe-core 4.14.1 via `@axe-core/playwright`, Lighthouse 13.6.0, Node 24.16 `fetch` |

Every result below comes from a script or command that was actually run against the server. Raw output is in `tests/a11y/results/`. Nothing was built and nothing under `src/` was changed.

> **Working tree note.** While this audit was running, other agents made uncommitted changes under `src/` that are **not in the running build**: `src/proxy.ts`, `src/app/work/[slug]/opengraph-image.tsx`, a `noindex` guard in `src/lib/site.ts`, `layout.tsx`, `robots.ts`, and others. Some of them appear to target S1, S2, S3 and S4 below. They are **unverified**. File:line references cite **HEAD**. After a rebuild, re-run `node tests/a11y/seo.mjs` and `node tests/a11y/axe-scan.mjs`.

---

## 1. Summary

**Scores (Lighthouse 13.6.0)**

| Page | Form factor | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| `/` | mobile | 97 | 100 | 100 |
| `/` | desktop | 97 | 100 | 100 |
| `/work/proving-ground` | mobile | 97 | 100 | 100 |
| `/work/proving-ground` | desktop | 97 | 100 | 100 |

The only scored a11y failure is `color-contrast` on the decorative footer wordmark (weight 7). `label-content-name-mismatch` also fails but has weight 0. The SEO score of 100 does **not** catch the localhost canonical problem (S1) or the missing case-study OG images (S2).

**axe-core:** 20 scans (5 pages × 2 viewports, 7 interaction states, 2 reduced-motion scans) found **66 violation nodes across 2 rules**:
- `color-contrast` ×19: `.footer-wordmark`, which is decorative and exempt.
- `label-content-name-mismatch` ×47: the header logo link, the featured project rows and the next-case link.

The mobile menu-open state had 0 violations.

**Findings:** 1 Critical, 2 High, 5 Medium, 15 Low (table in §9).

**What works well:**
- Skip link, native `<dialog>` menu (focus trap, Escape, focus restore).
- Tabs that follow APG.
- Skill matrix with roving focus.
- Inert collapsed accordion panels.
- Unreachable honeypot.
- Form error handling: focuses the first invalid field, with `aria-invalid` and `aria-describedby`.
- Single `h1` per page with no skipped levels; correct `lang`.
- Reduced motion handled completely.
- 2.5.8 target size passes.
- Reflow at 320 px and text spacing pass with no clipping.

---

## 2. Methods and exact commands

All scripts live in `tests/a11y/` and use the shared helpers in `tests/a11y/lib.mjs`. They are plain Node scripts using the `playwright` library API, not `playwright test`.

- **Desktop:** 1440×900, DPR 1.
- **Mobile:** 390×844, DPR 3, touch, iPhone UA.
- **Page preparation:** each page is loaded with `networkidle` and given 2.6 s for the hero entrance. It is then scrolled top to bottom in steps so every `[data-reveal]` gets `.is-in` (verified: 0 unrevealed) before measuring.

Run from the repo root (Git Bash or PowerShell):

```bash
node tests/a11y/axe-scan.mjs        # §3   → results/axe.json
node tests/a11y/keyboard.mjs        # §4   → results/keyboard.json
node tests/a11y/pagedown-focus.mjs  # §4   → results/pagedown-focus.json
node tests/a11y/semantics.mjs       # §5   → results/semantics.json, results/aria-<page>-<viewport>.yml
node tests/a11y/hover-content.mjs   # §5/§7 → results/hover-content.json
node tests/a11y/contrast.mjs        # §6   → results/contrast.json
node tests/a11y/motion.mjs          # §7   → results/motion.json
node tests/a11y/layout.mjs          # §7   → results/layout.json (target size, reflow, text spacing)
node tests/a11y/clip-check.mjs      # §7   overflow-clip verification + reflow screenshots
node tests/a11y/shots.mjs           # evidence screenshots → results/shots/
node tests/a11y/seo.mjs             # §8   → results/seo.json
```

Lighthouse (Git Bash, using Playwright's Chromium):

```bash
export CHROME_PATH="$(cygpath -w "$LOCALAPPDATA/ms-playwright/chromium-1255/chrome-win64/chrome.exe")"
export MSYS_NO_PATHCONV=1
npx --yes lighthouse@13.6.0 http://localhost:3100/ --only-categories=accessibility,seo,best-practices \
  --output=json --output-path=./home-mobile.json --quiet --chrome-flags="--headless=new --no-sandbox"
npx --yes lighthouse@13.6.0 http://localhost:3100/ --preset=desktop --only-categories=accessibility,seo,best-practices \
  --output=json --output-path=./home-desktop.json --quiet --chrome-flags="--headless=new --no-sandbox"
# same two commands for http://localhost:3100/work/proving-ground
```

The full reports were written to the session scratchpad. A summary with every failing audit and its node selectors is in `tests/a11y/results/lighthouse-summary.json`.

Spot checks: `curl -s -o /dev/null -w "%{http_code}" http://localhost:3100<path>` for status codes, and `curl -s http://localhost:3100/work/does-not-exist | head -c 2500` for the 404 shell.

---

## 3. axe-core results (tags `wcag2a wcag2aa wcag21a wcag21aa wcag22aa best-practice`)

| Scan | Rules | Nodes | Violations | Incomplete (needs review) |
| --- | --- | --- | --- | --- |
| home @desktop | 2 | 5 | color-contrast (1), label-content-name-mismatch (4) | color-contrast 69, th-has-data-cells 1 |
| proving-ground @desktop | 2 | 3 | color-contrast (1), label-content-name-mismatch (2) | color-contrast 20 |
| task-triad @desktop | 2 | 3 | color-contrast (1), label-content-name-mismatch (2) | color-contrast 9 |
| agent-eval-harness @desktop | 2 | 3 | color-contrast (1), label-content-name-mismatch (2) | color-contrast 9 |
| 404 @desktop | 2 | 2 | color-contrast (1), label-content-name-mismatch (1) | color-contrast 8 |
| home @desktop · accordion expanded | 2 | 4 | color-contrast (1), label-content-name-mismatch (3) | color-contrast 68, th-has-data-cells 1 |
| home @desktop · skill selected | 2 | 4 | color-contrast (1), label-content-name-mismatch (3) | color-contrast 65, th-has-data-cells 1 |
| home @desktop · form errors | 2 | 5 | color-contrast (1), label-content-name-mismatch (4) | color-contrast 66, th-has-data-cells 1 |
| proving-ground @desktop · arch tab 3 selected | 2 | 2 | color-contrast (1), label-content-name-mismatch (1) | color-contrast 11 |
| home @mobile | 2 | 5 | color-contrast (1), label-content-name-mismatch (4) | color-contrast 43 |
| proving-ground @mobile | 2 | 3 | color-contrast (1), label-content-name-mismatch (2) | color-contrast 13 |
| task-triad @mobile | 2 | 3 | color-contrast (1), label-content-name-mismatch (2) | color-contrast 8 |
| agent-eval-harness @mobile | 2 | 3 | color-contrast (1), label-content-name-mismatch (2) | color-contrast 8 |
| 404 @mobile | 2 | 2 | color-contrast (1), label-content-name-mismatch (1) | color-contrast 7 |
| home @mobile · menu open | 0 | 0 | — | color-contrast 15 |
| home @mobile · accordion expanded | 2 | 4 | color-contrast (1), label-content-name-mismatch (3) | color-contrast 43 |
| home @mobile · form errors | 2 | 5 | color-contrast (1), label-content-name-mismatch (4) | color-contrast 43 |
| proving-ground @mobile · arch tab 3 selected | 2 | 2 | color-contrast (1), label-content-name-mismatch (1) | color-contrast 11 |
| home @desktop · reduced motion, no scroll | 2 | 5 | color-contrast (1), label-content-name-mismatch (4) | color-contrast 69, th-has-data-cells 1 |
| proving-ground @desktop · reduced motion, no scroll | 2 | 3 | color-contrast (1), label-content-name-mismatch (2) | color-contrast 20 |

**Node targets:**
- **`color-contrast`:** `.footer-wordmark`, 1.12:1 (`#1a1a17` on `#0c0c0b`). This element is `aria-hidden` decorative text.
- **`label-content-name-mismatch`:**
  - `a[aria-label="Abhiraj Govind, home"]` (header logo, `.group`).
  - `a[data-preview-slug="proving-ground"]`, `a[data-preview-slug="task-triad"]`, `a[data-preview-slug="agent-eval-harness"]` (featured rows).
  - `.next-case-link`.
  - In scrolled states the header node is absent because it was translated off-screen.

**"Incomplete" color-contrast items.** These are text over the hero canvas, `aria-hidden` arrow glyphs, and nodes still overlapped by the reveal mask. All were resolved by the pixel-sampling method in §6.

---

## 4. Keyboard-only walkthrough

**Full tab order (desktop `/`, 43 stops, then cycles back to the skip link):**
1. Skip to content.
2. Header: Abhiraj Govind, home · About · Work · Experience · Skills · Contact · Résumé.
3. Hero: See the work · Résumé (PDF) · Re-run simulation.
4. Featured project rows: Proving Ground case study · Task Triad case study · Agent Eval Harness case study.
5. Earlier-work accordion buttons: Multi-Modal RAG · Audio Deepfake Detection.
6. Experience: Show all 7 steps · Proving Ground · Task Triad · Show all 6 steps · Agent Eval Harness.
7. Skill matrix: Python (single tab stop).
8. Evidence links ×7.
9. Contact: email · Copy email address · LinkedIn · GitHub · Download PDF · Name · Email · Message · Send message.
10. Footer: Email · LinkedIn · GitHub · Résumé (PDF) · Back to top.

**`/work/proving-ground` (17 stops):**
1. Skip to content.
2. Header (7 stops).
3. ← All work.
4. Architecture tab "01 Instruction" (single tab stop).
5. Tab panel.
6. Next case study: Task Triad.
7. Footer (5 stops).

**Mobile `/` (30 stops).** Same as desktop, except the header is the logo plus "Menu", and the matrix is a list with no controls.

**Recorded at every stop:** on-screen, effective opacity, inert/hidden ancestor, obscured (via `elementFromPoint`), focus ring clipped by an overflow ancestor, and computed outline. The result was 0 issues in all three walks:
- Every stop shows a 2px `#ffae2b` outline, offset 3px. Exceptions: work rows use offset 6px, `.matrix-skill` −2px and `.next-case-link` −6px.
- Form fields use a 2px amber underline (border plus box-shadow) instead of an outline.

| Check | Result | Evidence |
| --- | --- | --- |
| Skip link is the first stop and visible on focus; Enter focuses `main#main`; next Tab lands in main | PASS | `keyboard.json` checks |
| Collapsed accordion content not focusable (`inert`, 7 focusables hidden) | PASS | |
| Accordion: Enter expands and Tab enters the panel; Space collapses it | PASS | |
| Skill matrix: one tab stop; ↓/↑/Home/End move and select; Tab exits to evidence panel | PASS | |
| Tabs (APG): one tab stop; ←/→/Home/End move focus with automatic activation; wraps; panel `aria-labelledby` follows; Tab → tabpanel | PASS | |
| Honeypot: `tabindex=-1`, `aria-hidden` container, off-screen; never reached | PASS | |
| Empty submit: focus moves to Name; all 3 fields `aria-invalid=true`; error text via `aria-describedby` | PASS | |
| Menu dialog: Enter opens it and focuses Close; Tab ×12 and Shift+Tab ×4 stay inside (plus browser chrome); Escape closes and restores focus to Menu | PASS | |
| No keyboard traps (all three walks cycle back to the first stop) | PASS | |
| **Focus inside the auto-hidden header** | **FAIL (A1)** | `pagedown-focus.json`: 7 consecutive off-screen stops (rect top −51 to −54 px) on `/` (wheel and PageDown) and on `/work/proving-ground` (wheel). `results/shots/hidden-header-focus.png` |
| **Primary nav "Work" (Enter): next Tab continues in #work** | **FAIL (A3)** | Next stop is the "Experience" nav link; focus never enters the section |
| **Mobile menu → "Skills": next Tab continues in #skills** | **FAIL (A3)** | Focus is restored to Menu; the next Tab goes to the hero's "See the work" and the page scrolls back to the top |

---

## 5. Semantics

**Heading outlines**

Every page has one `h1` and no skipped levels (`semantics.json`).
- **Home:** h1 "Abhiraj Govind, Software Engineer, Ethara AI. Solved means verified."
  - Seven h2s (About … Let's talk), with h3/h4 below them. Mobile adds five h3 skill groups.
- **Case studies:** h1 is the project name, followed by 8–9 chapter h2s.
- **404:** h1 "Task not found."

**Landmarks**
- **Every page:** banner, `navigation "Primary"` (≥ md), main, contentinfo.
- **Home** also has:
  - One region per labelled section (8 in all), including the hero.
  - Two accordion regions.
  - `complementary "Selected skill"` and `complementary "Direct contact"`.
- **Case studies** also have one region per chapter (8–9) and `navigation "Next case study"`.

**Names and ARIA**
- **Accessible names:** no link or button lacks a name and none is symbol-only. The `→ ↗ ↓ ↻` glyphs are all `aria-hidden`.
- **Duplicate names:** "Résumé (PDF)" appears twice with the same URL (fine). "Repository (opens in a new tab)" appears twice with different URLs (A12).
- **ID references:** no duplicate IDs and no broken `aria-labelledby`/`describedby`/`controls` references on any page.

**Live regions**

| Scenario | Announcements |
| --- | --- |
| 30 s idle on `/` (the visible readout changed 6 times as the simulation re-ran) | 0. The readout is deliberately not live. |
| User presses "Re-run simulation" | 1: "Re-run complete: 2 of 24 simulated episodes solved." |
| ArrowDown ×5 in the skill matrix | 5 polite announcements, each on top of the focus announcement (A10) |

**Alternatives and hidden content**
- **Canvas:** `role="img"` with a descriptive `aria-label`.
- **Icon:** `icon.svg` has a `<title>`. The page has no `<img>` elements.
- **Pruned from the AX tree** (CDP `getPartialAXTree` → `ignored: ariaHiddenElement`): footer wordmark, cursor ring, preview panel, trajectory tip and honeypot input.

**Table**
- Chrome AX roles: 1 table, 13 columnheader, 35 rowheader (including group headers), 271 cell.
- The caption names the table and explains the keyboard model. Every dot cell has sr-only text ("Used in Proving Ground", "Listed on résumé", "Not used").

**Form**
- Each field has a `<label for>`.
- Required is conveyed by the `required` attribute.
- The character count is wired via `aria-describedby`, and error `<p>`s are `aria-live="off"`. Focus management handles errors instead.

---

## 6. Contrast

**Method (`contrast.mjs`)**
1. Each text run (an element with its own text nodes) is measured at its tight `Range.getClientRects()` boxes.
2. The computed foreground, including alpha × ancestor opacity, is compared against two backgrounds:
   - **(a)** the computed background-color chain;
   - **(b)** the **actual painted pixels**, read from a screenshot taken with all text set to `transparent`, sampled inside the text boxes and composited.
3. On home, measurement waits until the first simulation run has finished, so the canvas is at its densest.
4. The page is processed in viewport steps (the header region is excluded except at the top).

**Coverage:** 818 text runs (home and proving-ground at both viewports, plus 404 at desktop).

**Results:** every run meets 4.5:1 (or 3:1 for large text) against its computed background. One run, plus one partial, falls below threshold against real pixels, both over the canvas on mobile (A7).

| Pair (rendered) | Ratio | Where |
| --- | --- | --- |
| paper `#edece6` on ink / ink-2 | 16.53 / 15.84 | body, headings |
| mute `#a09f97` on ink / ink-2 / ink-3 | 7.36 / 7.06 / 6.56 | lead text, tags, nav |
| faint `#85847c` on ink / ink-2 / ink-3 | 5.21 / 4.99 / 4.64 | mono labels, metadata (smallest margin; still passes) |
| signal `#ffae2b` on ink / ink-2 | 10.57 / 10.13 | indices, accents, "Private repository" tag |
| ink on signal (primary button) | 10.57 | |
| fail `#ff6b5b` on ink | 7.00 | form errors (DESIGN.md says 6.6) |
| line-strong `#3d3d37` on ink | 1.79 | " / " separators in project meta (`aria-hidden`, decorative) |
| ink-3 on ink | 1.12 | footer wordmark (decorative, A9) |
| **Text over the canvas: hero kicker "Software Engineer" (12 px, mobile)** | **2.21 min; 2nd percentile 4.38** | amber strokes cross the glyphs (A7) |
| Text over the canvas: hero lead (18 px, mobile) | 3.57 min; 2nd percentile 6.62 | partial crossing |
| Text over the canvas: "verified." (desktop / mobile) | 8.41 / 7.47 min | passes |

**Non-text (1.4.11) and focus indicators**

| Component | Ratio vs adjacent | Verdict |
| --- | --- | --- |
| Focus outline `#ffae2b` vs ink / ink-2 / ink-3 | 10.57 / 10.13 / 9.42 | PASS |
| Contact input underline (rest), the only field boundary | **1.79** | **FAIL (A6)** |
| Contact input underline (invalid) `fail` | 7.00 | PASS |
| Matrix dot "used" (fill) | 10.13 | PASS |
| Matrix dot "résumé" (1.5px ring) | 7.36 | PASS; also distinguished by shape |
| Matrix dot "none" | 1.72 | n/a: it marks absence, and sr-only text carries the meaning |
| Arch marker active / done | 10.57 / 16.5 | PASS |
| Arch marker "todo" ring and track | 1.79 | Low (A13): stage labels carry the meaning |
| Ghost button, re-run and tag borders | 1.79 | n/a: the text label identifies the control |
| Accordion toggle ring | 1.79 | n/a: the +/− glyph is drawn in `currentColor` |

There is no placeholder text. The disabled submit button (`opacity: .75`, shown only while sending) is exempt.

---

## 7. Motion, flashing, target size, reflow, text spacing

**`prefers-reduced-motion: reduce`** (`motion.json`): every check passed.

| Check | Result |
| --- | --- |
| All 78 `[data-reveal]` elements visible at 300 ms with no scrolling | Yes |
| Hero lines | `transform: none` |
| `scroll-behavior` | `auto` |
| Canvas | One static frame: identical `toDataURL` at 3 s, 4 s and 14 s, so no auto re-run; the readout is final at 3 s |
| Cursor follower | Never shown (`data-visible=false`, opacity 0) |
| Magnetic CTA | `transform: none` |
| `.arch-packet` | `display: none` |
| Infinite animations | 0 on home and on the case study |
| View transition (home → proving-ground) | `::view-transition-group(root)` 0 ms |

**Without the preference:**
- **Simulation:** re-runs every ~7 s indefinitely while visible.
- **Infinite CSS loops:**
  - `arch-travel-x` on `.arch-packet` (case studies and accordion panels);
  - `exp-live-pulse` on `.exp-live`;
  - `mini-travel` inside the hidden, `aria-hidden` hover preview.
- **Result:** no user-facing pause control exists (A2).

**Flashing:**
- **Method:** canvas luminance sampled at 10 Hz for 8 s (80 frames).
- **Result:** at most 6,572 CSS px² changed per frame (mean 372) out of 926,092 px². No frame came near the general-flash area threshold (25% of a 341×256 field ≈ 21,824 px²), and nothing flashes 3 times or more per second. **PASS.**

**Target size (2.5.8):**
- **Coverage:** 71 targets (home desktop), 21 (proving-ground desktop), 29 (home mobile), 16 (proving-ground mobile).
- **Undersized:** 8 targets are under 24 px tall: footer links at 16–17 px, contact channel links at 19 px.
- **Result:** all 8 meet the **spacing exception** (no 24 px circle intersects a neighbour). 0 failures. **PASS.**

**Reflow (1.4.10) at 320×256 CSS px** (= 1280×1024 at 400%):
- `scrollWidth` = 320 on all 5 pages (no horizontal scroll).
- 0 text runs extend past the viewport.
- The only overflow is the decorative `aria-hidden` wordmark inside `footer { overflow: hidden }`.
- `.line` masks overflow by 2–10 px. This is within their `overflow-clip-margin` (10–20 px), so no glyphs are cut (confirmed with `clip-check.mjs` and `results/shots/reflow-320-hero.png`).
- The menu dialog scrolls (`overflow-y: auto`), and its last item scrolls into view on focus.
- The fixed header uses 68 of 256 px (27%) (A15).
- **PASS.**

**Text spacing (1.4.12):**
- **Override:** line-height 1.5, letter-spacing .12em, word-spacing .16em, paragraph margin 2em.
- **Result:** 0 newly clipped elements and no horizontal scroll on home and proving-ground at both viewports. **PASS.**

**Content on hover (1.4.13)** (`hover-content.json`):
- The project preview panel overlapped the hovered row's "Private repository" tag.
- Neither it nor the hero step-log tip is dismissed by Escape (A8).

---

## 8. SEO

**Head and status per page** (`seo.json`):

| Page | Status | Title (chars) | Description (chars) | Robots | Canonical | og:image |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | 200 | Abhiraj Govind: Software Engineer, AI agents & evaluation (57) | 175 | index, follow | `http://localhost:3000` | `http://localhost:3000/opengraph-image?b3caa213df0b6e3b` (unreachable: ECONNREFUSED) |
| `/work/proving-ground` | 200 | Proving Ground: DevOps RL environment · Abhiraj Govind (45) | 115 | index, follow | `http://localhost:3000/work/proving-ground` | **none** (twitter:image none) |
| `/work/task-triad` | 200 | Task Triad: Adversarial task tooling · Abhiraj Govind (50) | 136 | index, follow | `…/work/task-triad` | **none** |
| `/work/agent-eval-harness` | 200 | Agent Eval Harness: Agent evaluation pipeline · Abhiraj Govind (58) | 138 | index, follow | `…/work/agent-eval-harness` | **none** |
| `/work/does-not-exist` | 404 (repeat requests); **200 on the first request for a new slug** | none in server HTML | none | `noindex` | none | none |
| `/nope` | 404 | Not found · Abhiraj Govind | yes | `noindex, follow` | — | — |

**Metadata routes and assets**

| Asset | Status | Type | Size / dimensions |
| --- | --- | --- | --- |
| `/opengraph-image` | 200 | image/png | 1200×630, 59.5 KB |
| `/apple-icon` | 200 | image/png | 180×180 |
| `/icon.svg` | 200 | image/svg+xml | viewBox 0 0 32 32; has `<title>` |
| `/manifest.webmanifest` | 200 | application/manifest+json | Valid JSON. Icons: SVG plus 180 px PNG only |
| `/sitemap.xml` | 200 | application/xml | Well-formed; 4 `<loc>` (all indexable pages); absolute URLs, but on `http://localhost:3000`; each path returns 200 locally |
| `/robots.txt` | 200 | text/plain | `Allow: /`, `Disallow: /api/`, `Host: http://localhost:3000`, `Sitemap: http://localhost:3000/sitemap.xml` |
| `/Abhiraj_Govind_Resume.pdf` | 200 | application/pdf | 37.6 KB |
| `/favicon.ico` | **404** | | |
| `/work/proving-ground/opengraph-image` | **404** | | |

**Other checks**
- **Redirects:** `/work/proving-ground/` → 308 → `/work/proving-ground`. `/api/contact` (GET) → 405.
- **Internal links:** every internal link on the 5 pages resolves (200), and every `#anchor` target exists.

**JSON-LD:** one block per page, which parses.
- **Person:** `@id`, name, url, `mailto:` email, jobTitle, `worksFor` Organization, `alumniOf` CollegeOrUniversity, `knowsAbout`, `sameAs` GitHub/LinkedIn, and `subjectOf` ScholarlyArticle.
- **WebSite:** publisher points to the Person `@id`; `inLanguage` is `en`.
- **Verdict:** the fields are sensible. Gaps are listed in S8.

**What `siteUrl` falling back to `http://localhost:3000` means in this build.** `NEXT_PUBLIC_SITE_URL` and `VERCEL_PROJECT_PRODUCTION_URL` were both unset at build time, and the value is baked into prerendered HTML. As a result, every absolute URL points to `http://localhost:3000`:
- canonical, `og:url`, `og:image` and `twitter:image`;
- `rel=author`;
- the JSON-LD `@id` and `url`;
- sitemap `<loc>`;
- robots `Sitemap` and `Host`.

That is not even the port this server runs on. Deploying this artifact anywhere other than Vercel would tell search engines that the canonical site is localhost. It would also give link previews a dead image and make the sitemap point at unreachable URLs. Lighthouse SEO still scores 100. **Fix the build environment, not the score.**

---

## 9. Findings

Severity:
- **Critical:** blocks or misleads at scale.
- **High:** WCAG A/AA failure or SEO defect with broad user or ranking impact.
- **Medium:** WCAG failure with a workaround or limited reach.
- **Low:** minor, best practice or advisory.

| ID | Severity | WCAG SC / SEO area | Location | Evidence | Recommended fix |
| --- | --- | --- | --- | --- | --- |
| S1 | **Critical** | SEO: canonical / OG / sitemap / robots / JSON-LD | `src/lib/site.ts:10` (HEAD fallback), consumed in `layout.tsx`, `sitemap.ts`, `robots.ts`, `structured-data.ts` | All absolute URLs are `http://localhost:3000` (§8). The `og:image` URL is unreachable (ECONNREFUSED). Lighthouse SEO is 100 regardless. | Set `NEXT_PUBLIC_SITE_URL` in the build environment. Make production builds **fail** (not warn) when it resolves to localhost outside Vercel. The working tree adds a `noindex` fallback (unverified); keep it, but it only limits the damage. |
| S2 | **High** | SEO: social metadata | `src/app/work/[slug]/page.tsx:31-42` (child `openGraph`/`twitter` replace the root object; the root `opengraph-image` is not inherited) | `/work/proving-ground`, `/work/task-triad` and `/work/agent-eval-harness` have no `og:image` or `twitter:image`, yet declare `twitter:card=summary_large_image`. `/work/proving-ground/opengraph-image` → 404. | Add `app/work/[slug]/opengraph-image.tsx` (now present in the working tree, unverified) or set `images` in `generateMetadata`. Use the project title in its `alt`; the working-tree draft says only "Case study". |
| A1 | **High** | 2.4.11 Focus Not Obscured (Min), 2.4.7 Focus Visible | `src/components/layout/SiteHeader.tsx:24-41` (hide logic, line 33), `.site-header` | After the page scrolls down (wheel/trackpad, or PageDown), Tab moves focus through 7 header stops that sit at `top: −51…−54px`, entirely off-screen. Reproduced on `/` (wheel and PageDown) and on `/work/proving-ground` (wheel). Focusing a fixed element never scrolls, so focus stays invisible for all 7 stops. See `pagedown-focus.json` and `shots/hidden-header-focus.png`. | Reveal the header while it contains focus: `onFocusCapture={() => setHidden(false)}` on `<header>`, or CSS `.site-header:focus-within { translate: 0 }`. Also make the logic directional. Line 33 sets `hidden=false` whenever a frame moves ≤ 4 px down, so the header flickers back at the end of eased scrolls, which makes the behaviour timing-dependent. |
| A2 | Medium | 2.2.2 Pause, Stop, Hide (A) | `TrajectoryField.tsx:8, 240-248` (auto re-run); `work.css:433, 527` (`.arch-packet` infinite); `sections.css:102` (`exp-live-pulse` infinite) | Without reduced motion, the hero simulation re-runs every ~7 s for as long as it is visible. The packet and pulse loop forever on visible content (`motion.json`). There is no pause control; "Re-run" restarts the motion. Mitigation: `prefers-reduced-motion` stops all of it. | Add a visible Pause/Play toggle for the simulation, or run once without auto re-run (a single run under 5 s is exempt). Cap CSS loops with a finite `animation-iteration-count` (≤ 5 s total), or pause them via the same toggle. |
| A3 | Medium | 2.4.3 Focus Order | `SiteHeader.tsx:108-112` (desktop nav `next/link` hash links), `:69` (dialog `close` handler restores focus), `:170-173` (menu links) | Desktop: Enter on "Work" scrolls to `#work`, but the next Tab goes to "Experience" in the header. Mobile: choosing "Skills" restores focus to Menu, and the next Tab jumps back up to the hero ("See the work"), scrolling away from `#skills` (`keyboard.json`). | After in-page navigation, focus the target section (give the section or its h2 `tabIndex={-1}` and call `.focus({ preventScroll: true })`). Alternatively, use native `<a href="#id">` on the home page, since native fragment navigation moves the focus starting point. For menu links, set a flag so the dialog's `close` handler skips restoring focus to the Menu button. |
| A4 | Medium | 2.5.3 Label in Name (A) | `SiteHeader.tsx:90` | axe/Lighthouse `label-content-name-mismatch` on every page. Below 640 px the only visible text is "AG", but the name is "Abhiraj Govind, home", so a speech-input user can't say "click AG". | Include the visible text in the name, e.g. `aria-label="AG, Abhiraj Govind, home"`. Or drop `aria-label`, keep the visible text, and add an sr-only ", home". |
| A5 | Low | 2.5.3 Label in Name; 1.3.1 | `ProjectRow.tsx:19`; `src/app/work/[slug]/page.tsx:231` | axe flags the 3 featured rows and `.next-case-link`. `aria-label="Proving Ground case study"` hides the visible organization, category, period and stack tags from screen readers reading the link. The name still contains the title word, so speech activation works. | Remove `aria-label`. Let the content form the name, or use `aria-labelledby` = title id plus an sr-only "case study". Keep `aria-describedby` for the tagline. |
| A6 | Medium | 1.4.11 Non-text Contrast | `src/styles/contact.css:38` (`.contact-input` border-bottom `line-strong`) | The underline is the field's only visual boundary: `#3d3d37` on `#0c0c0b` = **1.79:1** (`contrast.json`, `shots/contact-form.png`). | Use a ≥ 3:1 colour for the rest-state underline, e.g. `#6b6a63` (3.60:1) or `faint` `#85847c` (5.21:1). Keep `signal` for focus and `fail` for errors. |
| A7 | Low | 1.4.3 Contrast (Minimum) | `src/styles/hero.css:165-176` (`.trajectory-layer` on narrow screens, `opacity: .5`) | On 390 px, amber strokes cross the 12 px kicker: worst pixel 2.21:1, 2nd percentile 4.38:1. The lead paragraph reaches a 3.57:1 minimum. Desktop passes (min 8.41). Depends on the run. `shots/hero-mobile.png`. | Below 64rem, extend the mask so the canvas fades out behind the text column (or lower its opacity there). Alternatively, add a text backing such as `text-shadow: 0 0 .4em var(--color-ink)` to `.hero-kicker` and `.hero-intro`. |
| A8 | Low | 1.4.13 Content on Hover or Focus | `ProjectPreview.tsx:108` (cursor preview), `TrajectoryField.tsx:371` (step-log tip) | Both overlays appear on pointer hover, stay after Escape, and can cover text: the preview overlapped the hovered row's "Private repository" tag (`hover-content.json`). Both are `aria-hidden` decorative duplicates. | Hide on `keydown` Escape (and on scroll). Position the preview so it never covers the row's own content. |
| A9 | Low | 1.4.3 (decorative exemption); Lighthouse a11y score | `src/components/layout/SiteFooter.tsx:37-42` (`.footer-wordmark`) | axe `color-contrast` serious, 1.12:1, on all 19 scans that render the footer. It is the only scored Lighthouse a11y failure (97 → 100 if resolved). | The element is exempt (decorative and `aria-hidden`; a logotype), so no WCAG change is required. To silence tooling, render it as an `aria-hidden` inline SVG `<text>`, or exclude `.footer-wordmark` in automated axe runs with a comment explaining why. |
| A10 | Low | 4.1.3 Status Messages (over-announcement) | `src/components/viz/SkillMatrix.tsx:233` (sr-only `aria-live="polite"`), `:195` (`aria-pressed` roving buttons) | ArrowDown ×5 produced 5 polite announcements on top of 5 focus announcements ("SQL, toggle button, pressed" + "SQL: used in 1 place, B.Tech coursework…"). | Announce only on explicit activation (Enter/Space/click), or debounce by about 500 ms. Consider `aria-describedby` from the focused button to the panel summary instead of a live region. |
| A11 | Low | 3.3.2 Labels or Instructions | `src/components/contact/ContactForm.tsx:302` | The visual "*" required marker is `aria-hidden` and never explained on screen. AT users get `required`. | Add "All fields are required" above the form, or drop the asterisks. |
| A12 | Low | 2.4.4 / 2.4.9 Link Purpose | `src/content/projects.ts:284, 328` (`label: "Repository"`); header `Résumé ↓` link | Two "Repository (opens in a new tab)" links go to different repos. They are distinguishable from their accordion region (passes 2.4.4 AA). The header "Résumé" download doesn't say it is a PDF. | Label as "Multi-Modal RAG repository" and similar; add "(PDF)" to the header download link. |
| A13 | Low | 1.3.1 / APG; 1.4.11 | `ArchitectureFlow.tsx:71`; `work.css` `.arch-marker` | Below 1024 px the tablist is vertical but has no `aria-orientation="vertical"`. ↑/↓ work anyway. The "todo" marker ring is 1.79:1. | Set `aria-orientation` from a media query, or leave it as is, since both axes are handled. Raise the todo ring to `faint` if the done/todo distinction is meant to carry meaning. |
| A14 | Low | 3.1.1 / 4.1.2 robustness (no-JS) | 404 for unknown `/work/*` slugs (`src/app/work/[slug]/page.tsx:58`) | The server HTML is Next's error shell `<html id="__next_error__">`: no `lang`, no `<title>`, no content until JS hydrates. After hydration it is fine (lang `en`, title "Not found · Abhiraj Govind"). `/nope` serves a full 404 document. | Same fix as S3. Rejecting unknown slugs before render serves the full `not-found.tsx` document. |
| A15 | Low | 1.4.10 Reflow (advisory) | `.site-header` (fixed, `--header-h` 4.25rem) | At 400% (320×256) the fixed header takes 68/256 px (27%) of the viewport whenever it is shown. | Make the header static (or auto-hide more aggressively) when `max-height: 30rem`. |
| S3 | Medium | SEO: status codes (soft 404) | `src/app/work/[slug]/page.tsx:13-15, 58` | The **first** request for an unseen slug returns **200** (`/work/fresh-probe-a1` → 200, then 404; `/work/Task-Triad2` → 200). The error shell carries `<meta name="robots" content="noindex">`, which limits the damage. | Validate the slug before rendering. The working-tree `src/proxy.ts` rewrites unknown slugs to a 404 route (unverified; re-run `seo.mjs` after rebuild). |
| S4 | Low | SEO: duplicate URLs | `/work/AGENT-EVAL-HARNESS` | Served the full Agent Eval Harness page with 200 on this Windows server. Likely a case-insensitive file lookup of the prerendered HTML. The canonical points to `/work/agent-eval-harness`, which limits impact. | Verify on the deploy target (Linux is case-sensitive). A slug allow-list in the proxy normalises this too. |
| S5 | Low | SEO: robots.txt | `src/app/robots.ts:8` | `Host: http://localhost:3000`. `Host` is non-standard (legacy Yandex) and must not include a scheme. | Remove `host`. |
| S6 | Low | SEO: icons / manifest | `src/app/manifest.ts:13`; no `favicon.ico` | `/favicon.ico` → 404. The manifest has no 192/512 PNG icons. | Add `app/favicon.ico` (or a rewrite to the SVG) and 192/512 PNG manifest icons. |
| S7 | Low | SEO: on-page copy | `src/content/profile.ts:12` (summary); `src/app/work/[slug]/page.tsx:80` | The home description is 175 chars, so expect truncation around 155–160. Case-study `h1` is only the name ("Proving Ground"); the category sits in a separate kicker, though the `<title>` includes it. | Trim the description to ≤ 160. Consider adding the category to the h1 (e.g. "Proving Ground, a DevOps RL environment") or an `h1` subtitle span. |
| S8 | Low | SEO: structured data | `src/lib/structured-data.ts` | Site-wide Person + WebSite on every page (valid). Case studies have no page-level type. `ScholarlyArticle.publisher` is a plain string. Person has no `image` or `description`. | Add a `CreativeWork`/`SoftwareSourceCode` plus `BreadcrumbList` per case study. Use `publisher: { "@type": "Organization", name }`. Add `description` (the profile summary) and `image` (the OG image URL) to Person. |

Severity counts: Critical 1 (S1) · High 2 (S2, A1) · Medium 5 (A2, A3, A4, A6, S3) · Low 15 (A5, A7–A15, S4–S8).

---

## 10. Notes

- `docs/DESIGN.md` contrast values are slightly off for two tokens: `fail` on ink is 7.00:1 (doc says 6.6) and `pass` is 12.73:1 (doc says 12.9). Both still pass.
- Lighthouse runs used headless Chromium 159 on Windows. Their numbers can differ slightly from PageSpeed Insights, but none of the failing audits depend on timing.
- `tests/a11y/` scripts are re-runnable against any server: `A11Y_BASE=https://… node tests/a11y/seo.mjs`. They are not part of `playwright.config.ts` (`testDir: tests/e2e`), so they don't affect the e2e suite.

---

## Regression round (e00376c)

| | |
| --- | --- |
| Date | 2026-11-26 |
| Target | `http://localhost:3100`, production build of `e00376c` (`.next/BUILD_ID` `2ivOjyc0ZzPL6E4v2rBm7`, 20:23), built with `NEXT_PUBLIC_SITE_URL=http://localhost:3100`. HEAD is now `b9c7a4b`, which only changes `.gitignore` and test files. |
| Rules | No rebuild, no server restart, no `src/` edits. Every result below was produced in this round against that server. |

### R.1 Method changes

The same scripts were re-run. Selectors were updated for the new markup:
- project rows: `li[data-preview-slug] a.work-row-link`;
- honeypot: `.contact-hp input`.

The checks were extended as follows:
- **`keyboard.mjs`**
  - Reads focus rings drawn on `::after`/`::before`; the stretched-link rows draw theirs on `::after`.
  - New checks: Pause toggle, matrix live region, "All fields are required." note, footer nav, and case study → home hash navigation.
  - The mobile menu check now accepts the next focusable *after* `#skills` in DOM order, because `#skills` has no controls on mobile.
- **`axe-scan.mjs`:** new "simulation paused" state at both viewports (22 scans in total).
- **`semantics.mjs`:** presses Enter after 5 ArrowDowns in the matrix.
- **`motion.mjs`:** a long-run check at 39–43 s (auto re-run cap) and a list of infinite animations at that point.
- **`seo.mjs`:** fetches every page's `og:image`/`twitter:image` as published. It also probes never-seen slugs on their **first** request.
- **New `client-nav.mjs`:** client-side navigation through Next's `<Activity>`-preserved routes. After each step it records duplicate IDs (all vs. rendered), IDREFs resolving into hidden routes, Tab stops into hidden routes, the route announcer and axe results.
- **New `spot-checks.mjs`:** `aria-orientation` per viewport; footer links on the home page vs. cross-page; "Back to top".

**Results:** round-1 output was moved to `tests/a11y/results/round-1/`, which is now gitignored. Round-2 output is in `tests/a11y/results/` (`logs/*.log` holds console output).

```bash
node tests/a11y/axe-scan.mjs && node tests/a11y/keyboard.mjs && node tests/a11y/pagedown-focus.mjs
node tests/a11y/semantics.mjs && node tests/a11y/contrast.mjs && node tests/a11y/motion.mjs
node tests/a11y/layout.mjs && node tests/a11y/hover-content.mjs && node tests/a11y/clip-check.mjs
node tests/a11y/client-nav.mjs && node tests/a11y/spot-checks.mjs && node tests/a11y/shots.mjs
node tests/a11y/seo.mjs
# Lighthouse: same four commands as §2 (13.6.0, Playwright Chromium via CHROME_PATH) → results/lighthouse-summary.json
```

### R.2 Scores and counts

| Page | Form factor | Accessibility | Best practices | SEO | Round 1 |
| --- | --- | --- | --- | --- | --- |
| `/` | mobile | **100** | 100 | 100 | 97 / 100 / 100 |
| `/` | desktop | **100** | 100 | 100 | 97 / 100 / 100 |
| `/work/proving-ground` | mobile | **100** | 100 | 100 | 97 / 100 / 100 |
| `/work/proving-ground` | desktop | **100** | 100 | 100 | 97 / 100 / 100 |

Lighthouse reported no failing audit in any category.

**axe-core: 0 violations across 22 scans.**
- **Coverage:** 5 pages × 2 viewports, plus these states:
  - accordion expanded, simulation paused and form errors (both viewports);
  - skill selected (desktop);
  - menu open (mobile);
  - architecture tab 3 (both viewports);
  - 2 reduced-motion scans.
- **Client navigation:** another 10 axe runs during the client-navigation sequence were also all 0.
- **Round 1:** 66 nodes across 2 rules.
- **"Incomplete" items** are limited to `color-contrast` (arrow glyphs, the hero canvas overlap, the case-study gradient) and one `th-has-data-cells`. The pixel method below resolves them.

| Check | Round 2 result |
| --- | --- |
| Keyboard walk | 49 stops on `/` desktop, 22 on `/work/proving-ground`, 36 on `/` mobile. 0 stops off-screen, obscured, clipped or ring-less; stretched-link rows show a 2px amber `::after` ring. 19 of 20 targeted checks pass (the failure is N1) |
| Focus inside the auto-hiding header | 0 invisible stops in all 4 variants (PageDown/wheel × `/` and `/work/proving-ground`; round 1: 7, 0, 7, 7) |
| Semantics | 1 `h1` per page, no skipped levels, no unnamed or symbol-only controls, 0 duplicate IDs on initial load, 0 broken IDREFs, no ambiguous link names (round 1: "Repository" ×2) |
| Live regions | Idle 30 s: 0. User re-run: 1. Matrix ArrowDown ×5: **0** (round 1: 5). Then Enter: 1 |
| Contrast (852 text runs, computed + painted pixels) | 0 below threshold. The lowest rendered pair is `faint` on `ink-2` at 4.99:1; the lowest on mobile is 5.19:1. Text no longer overlaps the canvas on mobile |
| Non-text | Contact underline **5.21:1** (was 1.79). Arch "todo" ring **5.21:1** (was 1.79). Focus ring 9.42–10.57:1 |
| Motion, no preference | Canvas static at 39–43 s; 0 infinite animations on `/` and `/work/proving-ground` (round 1: 6 and 1). The Pause toggle freezes the canvas (`aria-pressed=true`) |
| Motion, reduced | All still pass: content visible at 300 ms, static canvas, no cursor or magnetic effects, `scroll-behavior: auto`, 0 ms view-transition, no Pause button (none needed) |
| Flashing | At most 6,515 px² changed per frame against a 21,824 px² threshold. PASS |
| Target size (2.5.8) | 77/26/35/21 targets; 13 under 24 px (footer links); 0 failures under the spacing exception |
| Reflow at 320×256 / text spacing | No horizontal scroll and no clipped text on 5 pages; menu scrollable; 0 new clips under 1.4.12 |
| Hover content | Preview panel and step-log tip are both dismissed by Escape |
| Client navigation (`<Activity>`) | Hidden routes are `display:none`. 0 Tab stops into hidden routes. 0 IDREFs resolve into a hidden route (Next moves the active route first in the DOM). Route announcer (`aria-live=assertive`) announces each title; 1 visible `h1`/`main` at every step; axe 0 |

### R.3 Re-verification of round-1 findings

| ID | Sev (R1) | Status | Evidence (round 2) |
| --- | --- | --- | --- |
| S1 | Critical | **Fixed** | Canonical, `og:url` (case studies), `og:image`, `twitter:image`, JSON-LD `@id`/`url`, `rel=author`, sitemap `<loc>` and robots `Sitemap` all use `http://localhost:3100`. The published `og:image` URL returns 200. The build-time guard (`next.config.ts` throws in `PHASE_PRODUCTION_BUILD`) and the `noindex` fallback were **code-reviewed only**; verifying them needs a rebuild, which is out of scope. |
| S2 | High | **Fixed** | `/work/{proving-ground,task-triad,agent-eval-harness}` publish `og:image` and `twitter:image` at `/work/<slug>/opengraph-image?…`, each returning 200 `image/png` 1200×630. Residual: generic alt text, see N5. |
| S3 | Medium | **Fixed** | A never-seen slug returns `404` on its **first** request with a full HTML document (`lang=en`, `<title>Not found · Abhiraj Govind`, `noindex`); repeat requests also return 404. |
| S4 | Low | **Fixed** | `/work/AGENT-EVAL-HARNESS` and `/work/Proving-Ground` → 404 (proxy allow-list). |
| S5 | Low | **Fixed** | `robots.txt` contains `Allow: /`, `Disallow: /api/` and `Sitemap:`, with no `Host`. |
| S6 | Low | **Partly fixed** | `/favicon.ico` → 200, served as the SVG icon (`image/svg+xml`) via a rewrite. The manifest still has no 192/512 PNG icons. |
| S7 | Low | **Partly fixed** | The home description is now 159 chars. Case-study `h1` is still just the project name. |
| S8 | Low | **Partly fixed** | Person now has `description` and `image` (200 PNG), and `publisher` is an Organization. There is still no per-case-study `CreativeWork`/`BreadcrumbList`. |
| A1 | High | **Fixed** | `pagedown-focus.json`: 0 invisible stops (was 7). The header's `onFocus` reveals it, as shown in `shots/hidden-header-focus.png`. |
| A2 | Medium | **Fixed** | Auto re-runs are capped at 2, and the canvas is static at 39–43 s. A keyboard-operable Pause toggle has `aria-pressed`. The packet makes one pass per selection, and the live-dot pulse plays 2 iterations. 0 infinite animations. |
| A3 | Medium | **Fixed (one new instance: N1)** | Primary nav → focus on `h2#work-heading`, and the next Tab is "Proving Ground". The mobile menu → focus on the Skills heading, and the next Tab continues forward. Case study → Primary "Work" lands focus on `h2#work-heading`. A footer link used from a case study lands focus on `h2#skills-heading`. The hero "See the work" `HashLink` uses the same `focusSection` but was **not exercised separately**. |
| A4 | Medium | **Fixed** | The logo link is named "AG Abhiraj Govind", which contains the visible "AG"; axe `label-content-name-mismatch` = 0. |
| A5 | Low | **Fixed** | Stretched-link rows are named by their visible title ("Proving Ground") with the tagline as description; the meta and tags are now outside the link. The next-case link is named by its title inside `nav "Next case study"`. |
| A6 | Medium | **Fixed** | Underline uses `faint`, 5.21:1. |
| A7 | Low | **Fixed** | Below 64rem the canvas is an in-flow band below the CTAs (`shots/hero-mobile.png`). No text run on mobile has a background pixel below 5.19:1. |
| A8 | Low | **Fixed** | Escape hides both overlays (`stillShownAfterEscape: false`). |
| A9 | Low | **Fixed** | The wordmark text comes from `::before { content: attr(data-wordmark) }`. axe and Lighthouse color-contrast both pass. |
| A10 | Low | **Fixed** | Arrow keys: 0 announcements. Enter: 1. |
| A11 | Low | **Fixed** | A visible "* All fields are required." note sits above the fields. |
| A12 | Low | **Fixed** | Links read "Multi-Modal RAG repository", "Audio Deepfake Detection repository" and "Agent Eval Harness repository". The header download is named "Résumé (PDF)". |
| A13 | Low | **Fixed** | `aria-orientation` is `horizontal` at 1440 and `vertical` at 390, matching the layout. ArrowDown works at both widths. The todo ring is 5.21:1. |
| A14 | Low | **Fixed** | The 404 for unknown slugs is a full document (`lang`, `<title>`, content) on first and repeat requests. |
| A15 | Low | **Not fixed** (advisory) | At 320×256 the fixed header still takes 68 px of 256 (27%). |

### R.4 New findings

| ID | Severity | WCAG SC / SEO area | Location | Evidence | Recommended fix |
| --- | --- | --- | --- | --- | --- |
| N1 | Medium | 2.4.3 Focus Order | `src/components/layout/SiteFooter.tsx:39` (footer "Index" `<Link href="/#…">`) | On `/`, Enter on footer "Experience" scrolls to the section but focus stays on the footer link (`spot-checks.json`). With footer "About", the next Tab went to footer "Work" and the page scrolled back from y≈958 to y≈10,523 (`keyboard.json`). Used from a case study it works: focus lands on `h2#skills-heading`. | Give the footer links the same behaviour as the header: a small client link that calls `focusSection(id)` when `pathname === "/"`. Reusing the header's `onNavClick` logic, or a `NavHashLink` client component, would cover both headers and the footer. |
| N2 | Low | 4.1.2 robustness / HTML validity (advisory) | `src/app/work/[slug]/page.tsx` (fixed IDs: `case-problem` … `case-links`, `next-case-tagline`) | After client navigation between case studies, Next keeps earlier routes mounted but hidden. Up to 9 IDs exist ×2–3 in the DOM. No user impact was observed: the copies are `display:none`, 0 IDREFs resolve into a hidden route, axe reports 0, and Tab never enters them. Correctness currently depends on Next placing the active route first. | Suffix the IDs with the slug (`case-problem-${slug}`, `next-case-tagline-${slug}`) or use `useId()` in `CaseSection` and the next-case link. |
| N3 | Low | SEO: Open Graph | `src/app/page.tsx:10-12` (deliberately no `openGraph`); `src/app/layout.tsx` (no `openGraph.url`) | The home page publishes no `og:url`; the case studies do. | Build the home `openGraph` in `page.tsx` from a shared object (so nothing is lost) and add `url: "/"`. |
| N4 | Low | SEO: robots meta | `src/app/not-found.tsx:8` plus Next's injected 404 meta | Unknown slugs return two robots tags: `noindex` and `noindex, follow`. Both say noindex, so the effect is consistent, but the markup is redundant. | Drop `robots` from `not-found.tsx` metadata, or accept the duplicate. |
| N5 | Low | SEO: social image alt | `src/app/work/[slug]/opengraph-image.tsx:6` | `og:image:alt` is "Case study" on all three case studies. | Use `generateImageMetadata` to emit a per-project alt, e.g. "Proving Ground: DevOps RL environment, case study". |

**Checked with no issue:**
- **New footer landmark:** `navigation "Footer"` sits inside `contentinfo`.
- **Landmark labels:** Primary, Footer, Next case study, plus Mobile inside the dialog; none duplicated.
- **Duplicate link names:** header and footer index links share a name and a URL, so they aren't ambiguous.
- **Pause button:**
  - The name stays "Pause" with `aria-pressed` and an `aria-hidden` ❚❚/▶ glyph, which is correct for the toggle-button pattern.
  - Pressed state is shown in amber with a 2px amber focus ring.
  - It is hidden under reduced motion.
- **`content-visibility: auto` sections:** in-page navigation still lands sections 84 px below the top (the header plus 1rem) and keeps focus there. Contrast, reflow and AX checks are unaffected.

### R.5 Status summary

All 23 round-1 findings were re-checked:
- **Fixed (19):** S1–S5 and A1–A14.
- **Partly fixed (3):** S6, S7, S8.
- **Not fixed (1):** A15, an advisory.

A3 is fixed in every reported location, but the same pattern reappears in the new footer nav (N1).

**New findings: 5.**
- Medium: N1.
- Low: N2–N5.

**Open now:**
- Medium: N1.
- Low: A15, S6, S7, S8, N2–N5.
- Critical or High: none.
