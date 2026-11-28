# Final engineering report

**Project:** personal portfolio of Abhiraj Govind
**Build verified:** commit `058f2fd`, production build served by `next start` on `http://localhost:3100`
**Date:** 2026-11-26

> **Note (2026-11-28):** the Ethara projects were renamed to descriptive stand-ins (Proving Ground, Task Triad, Agent Eval Harness), and internal names, component names and company repository links were removed. The audit reports in `docs/audits/` were updated to the new names and URLs. Re-verified after the rename: 106/106 unit tests. The full e2e suite gave 749 passed and 1 failed: WebKit reported a framework page-data fetch it cancels during back/forward spam. That message is now allowed in that one adversarial test, which then passed 54/54. The same pass fixed collapsed "Earlier work" content so it is never focusable before hydration (it is now `visibility: hidden` as well as transparent).

> **Note (2026-11-28, later):** the Software Engineer role at Ethara AI ended in November 2026. Experience now reads Jul 2026 – Nov 2026 (5 months), role and contribution text is in the past tense, and the hero, social card, meta description and structured data no longer name a current employer (`worksFor` is emitted only while a role has no end date). A unit test now fails if any published string calls a role current once every role has ended. Re-verified: 108/108 unit tests, and the full e2e suite passed 750 with 0 failures (78 skipped by design).

Every number in this report was measured on that build. The method and the raw evidence for each result are in the linked audit reports.

---

## Summary

| Area | Result |
| --- | --- |
| Production build | Succeeds: 17 routes, 3 prerendered case studies, 3 per-case social images, plus the proxy |
| Unit tests (Vitest) | **105 passed / 0 failed** (13 files) |
| End-to-end (Playwright, 6 browser projects) | **708 passed / 0 failed / 78 skipped**. The skips are intentional viewport and engine gates (see §8). |
| Lighthouse 13.6.0, 18 runs | **100 / 100 / 100 / 100** (Performance, Accessibility, Best Practices, SEO) on every run |
| axe-core (WCAG 2.0–2.2 A/AA + best practice) | **0 violations** across 22 page and interaction-state scans |
| `npm audit` | **0 vulnerabilities** (all and production-only) |
| Type-check / lint | `tsc --noEmit` clean; ESLint 0 errors, 0 warnings |
| Known Critical/High issues | None open in the application (see §9 for one High outside this repository) |

---

## 1. Website architecture

Full details are in [`ARCHITECTURE.md`](ARCHITECTURE.md).

- **Static-first.** Every page is prerendered at build time with Next.js 16 Cache Components. The only server endpoint is `POST /api/contact`.
- **Content database.** All copy lives in typed modules in `src/content/`: profile, experience, projects, skills, recognition and section copy. Components only render it. Tests in `tests/unit/content.test.ts` enforce the references between content (skills → evidence sources, roles → projects) and the honesty rules: no "%" metric claims, no phone numbers, no placeholders.
- **Real 404s.** `src/proxy.ts` rejects unknown `/work/:slug` paths (and nested routes such as their social images) before rendering. Without it, the prerendered shell would answer 200 and the not-found page would only stream in afterwards.
- **Client islands only where needed:** the hero canvas, cursor, magnetic buttons, reveal observer, header (scroll-spy and the mobile `<dialog>`), section links, skill matrix, architecture tabs, project preview, accordion state, step lists, and the contact form.
- **Progressive enhancement.** Without JavaScript, all content is visible and reachable: earlier work and architecture stages are expanded, and the footer index serves as navigation. A 3.5 s failsafe shows everything if hydration never happens; if hydration comes late, the page restores interactive state.
- **Canonical URL guard.** `next build` fails without `NEXT_PUBLIC_SITE_URL` (or Vercel's production domain), so localhost URLs can't ship in canonical, Open Graph, JSON-LD or sitemap output.

## 2. Technology stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16.4 (App Router, Turbopack, Cache Components, Partial Prefetching, Proxy) |
| UI | React 19.3 (`<ViewTransition>` for the title morph between pages) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4: tokens in `@theme`, area stylesheets in `@layer components` |
| Fonts | `next/font`: Archivo (variable `wdth` 62–125 and `wght`), JetBrains Mono |
| Email | Resend REST API via `fetch` (no SDK) |
| Testing | Vitest, Playwright, `@axe-core/playwright`, Lighthouse CLI |

**Runtime dependencies: 3** (`next`, `react`, `react-dom`). No animation, 3D, UI-kit or form libraries are used. Each effect is a small hand-written primitive; the reasons are in ARCHITECTURE.md.

## 3. Implemented features

- **Hero.** The statement "Solved means verified.": the condensed "Solved means" contrasts with an amber "verified." that opens to the expanded width. Below it are the lead paragraph, magnetic "See the work" and résumé download buttons, a readout strip, and the **trajectory field**.
  - The trajectory field is a Canvas 2D simulation of agent episodes on a lattice. Most episodes stall (×); a few reach the verifier in amber.
  - It is labelled as illustrative and has Pause and Re-run controls.
  - Hovering shows a step log.
  - It pauses when off-screen or when the tab is hidden, and stops after three runs.
- **About.** A pull statement, the narrative, four operating principles (each with its "src:" from the résumé), and core strengths.
- **Work.**
  - Three featured case studies (Proving Ground, Task Triad, Agent Eval Harness), shown as editorial rows. Titles widen on hover, and a cursor-following preview shows a mini architecture.
  - Each case study page has: problem, approach, an interactive architecture flow (ARIA tabs), an example task (Proving Ground), contribution, challenges, outcome, an evidence ledger of sources, links, and a next-case link.
  - "Earlier work" (Multi-Modal RAG, Audio Deepfake Detection) is an accordion with honest framing and no unverified metrics.
- **Experience.** A timeline with a scroll-linked progress rail and roles shown as numbered steps, with "Show all" toggles, stack tags and related-work links. It also has a milestone strip.
- **Skills.** An evidence matrix of skills × sources (projects, roles, education, résumé), built as a real `<table>` with crosshair highlighting and a detail panel. Below 1024px it becomes grouped lists. It has no self-rated bars.
- **Recognition.** The publication (citation only), the intern-to-full-time conversion, and education.
- **Contact.**
  - Direct links: email with a copy button, LinkedIn, GitHub, and the résumé.
  - A validated form backed by a rate-limited, same-origin, honeypot-protected Resend endpoint. It falls back to the email address when sending isn't configured.
- **SEO.**
  - Per-page metadata and canonicals.
  - Open Graph and Twitter cards with generated images: a site card plus one per case study.
  - JSON-LD: Person/WebSite site-wide, and CreativeWork/BreadcrumbList for each case study.
  - Sitemap, robots and manifest, plus SVG, apple and favicon icons.
- **Security headers:** CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options and COOP.

## 4. Design and animation details

Full details are in [`DESIGN.md`](DESIGN.md).

- **Concept: "measured, never claimed."** This is the principle behind the owner's work at Ethara, applied to the site itself: every claim traces to a source in [`CONTENT_SOURCES.md`](CONTENT_SOURCES.md).
- **Visual identity.** Instrument-grade editorial: near-black ink, paper-white type and one amber signal color. It uses hairline rules, monospace margin annotations (`§02`, `src:`) and an asymmetric 12-column grid. The typographic signature is width-shifting Archivo (`font-stretch`).
- **Motion system.** Easing and duration tokens, plus a spring curve sampled into CSS `linear()`. Motion is applied as follows:
  - CSS-only hero entrance, so the LCP text never waits on JavaScript.
  - One shared IntersectionObserver for scroll reveals.
  - Masked line reveals for headings.
  - A shared-element title morph between home and case studies (View Transitions).
  - Magnetic CTAs and the cursor follower (fine pointers only).
  - A scroll-linked progress bar and experience rail (CSS scroll-driven animations, with a static fallback).
  - The architecture packet and the canvas.
- **Motion rules.** Only transform, opacity, clip-path and font axes are animated. Every loop is finite or pausable (WCAG 2.2.2). Under `prefers-reduced-motion`, everything is static and visible, the canvas draws one frame, and the cursor, magnetic and view-transition effects are off.

## 5. Security audit findings

Reports: [`audits/SECURITY.md`](audits/SECURITY.md) (two rounds, with commands and evidence) and [`SECURITY.md`](SECURITY.md) (controls, residual risks and checklist).

- **Round 1:** 8 findings (1 High outside this repository) and 10 informational. Clean results:
  - `npm audit` 0.
  - No secrets in the tree or the git history.
  - No source maps served.
  - JSON-LD escaped.
  - All external links use `noopener noreferrer`.
  - CSRF blocked by the JSON-only rule plus the same-origin check.
  - Open-redirect, traversal and header-injection probes failed.
- **Fixed:**
  - Rate-limit keys are now strict IP parsing: no zone ids, a 45-character cap, IPv6 bucketed by /64.
  - Bidi, C1, tag and zero-width characters are stripped (ZWNJ/ZWJ kept for Persian and Indic names).
  - Names need two letters.
  - The body cap is sized for valid Unicode payloads, and client aborts return 400.
  - The honeypot was renamed so autofill can't trigger it.
  - The form can't post natively before hydration.
  - The CSP `blob:` sources were removed.
  - `upgrade-insecure-requests` is sent only on https origins.
  - HSTS no longer has `preload`.
  - Unknown slugs (including nested image routes) 404 before rendering, so cache entries can't grow without limit.
  - The build fails without a valid site URL.
- **Regression round:** two new findings (SEC-19 Medium, SEC-20 Low), both fixed in `058f2fd`. The "Trojan Source" pattern (raw invisible characters in a regex) was found and fixed, and a test now guards all of `src/` against it.
- **Accepted residual risks** (documented in SECURITY.md):
  - The CSP keeps `'unsafe-inline'` for scripts, the trade-off for static rendering without nonces. No user content is ever rendered as HTML.
  - The in-memory rate limiter applies per serverless instance, and can be spoofed if the site is hosted outside Vercel.
  - Live Resend delivery was not tested: no API key was available, so no email was sent during testing.

**This does not mean the application is completely secure.** It means no Critical or High issue is known in the application after two independent audit rounds.

## 6. Performance audit results

Report: [`audits/PERFORMANCE.md`](audits/PERFORMANCE.md) (two rounds, plus raw traces).

Final measurement: Lighthouse 13.6.0 against `localhost:3100`, with default mobile throttling and the desktop preset, 3 runs each, CPU benchmark index around 3,400.

| Page | Form factor | Performance | LCP (median, range) | TBT | CLS |
| --- | --- | --- | --- | --- | --- |
| `/` | mobile | 100, 100, 100 | 908 ms (905–941) | 73 ms | 0 |
| `/` | desktop | 100, 100, 100 | 288 ms (268–291) | 0 ms | 0 |
| `/work/proving-ground` | mobile | 100, 100, 100 | 905 ms (905–906) | 30 ms | 0 |
| `/work/proving-ground` | desktop | 100, 100, 100 | 247 ms | 0 ms | 0 |
| `/work/task-triad` | mobile | 100, 100, 100 | 906 ms (905–906) | 29 ms | 0 |
| `/work/task-triad` | desktop | 100, 100, 100 | 247 ms | 0 ms | 0 |

Accessibility, Best Practices and SEO scored 100 on all 18 runs.

Improvements from the audit rounds:
- **Case-study LCP:** 646 ms → 247 ms on desktop. The summary is no longer gated on JavaScript.
- **Skill-matrix interaction:** React re-renders on hover are gone, and transition events per click dropped from 903 to about 120.
- **Bundles:** client bundles no longer pull in the full content barrel (−6.1 KB gzip on every route).
- **Idle cost:** infinite CSS loops no longer burn compositor frames.
- **Canvas:** pauses off-screen and when the tab is hidden, and memory was flat across repeated runs.

`content-visibility: auto` was tried and **reverted**. It cut layout time by 16%, but broke anchor navigation (landings were off by up to 4,400 px on mobile), so correctness won.

**Limitations:** the localhost server has no CDN, HTTP/2 or production compression, so re-measure after deployment. Two optimizations were not done:
- Self-hosting subset fonts. They are currently 130 KB, and the width axis accounts for 55 KB of that.
- Inlining the critical CSS.

## 7. Accessibility results

Report: [`audits/ACCESSIBILITY_SEO.md`](audits/ACCESSIBILITY_SEO.md) (two rounds, plus scripts in `tests/a11y/`).

- **Round 1:** Lighthouse Accessibility 97, axe 66 violation nodes (label-in-name and decorative contrast), 23 findings: 1 Critical (SEO, localhost URLs), 2 High, 5 Medium, 15 Low.
- **Final:** Lighthouse Accessibility **100** on every page tested, **0 axe violations** in 22 scans. The scans cover:
  - 5 pages at 2 viewports.
  - Interaction states: menu open, accordion expanded, skill selected, simulation paused, form errors, architecture tab selected.
  - Reduced motion.
- **Fixed:**
  - Focus can no longer be obscured by the auto-hiding header (WCAG 2.4.11).
  - Focus follows in-page navigation from the header, the mobile menu and the footer (2.4.3).
  - Label-in-name (2.5.3).
  - The form underline and architecture ring now meet non-text contrast (1.4.11).
  - Motion: pause control and finite loops (2.2.2).
  - Overlays dismiss with Escape (1.4.13).
  - Live regions don't over-announce (4.1.3).
  - The form states that all fields are required (3.3.2).
  - Link purpose (2.4.4).
  - `aria-orientation` on the tabs.
- **Verified by script:**
  - Keyboard-only walkthrough with no traps.
  - The skip link works.
  - The `<dialog>` menu traps and restores focus.
  - Targets are at least 24×24 px.
  - Reflow at 320 px.
  - Text-spacing override.
  - Contrast of rendered text, including text near the canvas.
- **Not done:** manual testing with real screen readers (NVDA, JAWS, VoiceOver) and real assistive devices. Semantics were checked through the accessibility tree and axe only.

## 8. Testing results

| Suite | Command | Result |
| --- | --- | --- |
| Unit and integration (Vitest) | `npm test` | **105 / 105 passed.** Covers validation (including Unicode), client-IP keys, the rate limiter, the route handler (every status path), the mailer, content integrity, date formatting, the trajectory engine (75 seed/size combinations), the case-study routing guard, the site-URL resolver, structured data, and source hygiene. |
| End-to-end (Playwright 1.65) | `npm run test:e2e` | **708 passed, 0 failed, 78 skipped** in 5.9 min |
| Accessibility | `node tests/a11y/axe-scan.mjs` (and the other scripts) | 0 violations |
| Performance and SEO | Lighthouse (see §6) | 100 across the board |

End-to-end results by project:

| Project | Passed | Failed | Skipped |
| --- | --- | --- | --- |
| Desktop Chromium | 128 | 0 | 3 |
| Desktop Firefox | 125 | 0 | 6 |
| Desktop WebKit | 125 | 0 | 6 |
| Mobile Chromium (Pixel 7) | 110 | 0 | 21 |
| Mobile WebKit (iPhone 14) | 107 | 0 | 24 |
| Tablet | 113 | 0 | 18 |

Skips are deliberate. They cover tests that don't apply to a form factor (desktop nav on phones, the mobile menu on desktop), and inputs Playwright can't send in some engines (wheel events in mobile WebKit).

What the e2e suite covers:
- Navigation: anchors, hide-on-scroll, focus reveal, the skip link, and the mobile menu (modal behavior, Escape, focus return, scroll lock).
- The hero simulation, including rapid re-runs.
- Case studies: chapters, keyboard tabs, next-case chain, stretched links, and real 404s on the first request.
- Earlier-work accordion, experience steps and the skill matrix.
- The contact form: client validation, and mocked 200/422/429/500/502/503 responses plus network failure, honeypot and copy-email.
- Zero console errors on every page in every engine.
- No horizontal overflow at 320, 375, 768, 1024 and 1440 px.
- Reduced motion and JavaScript disabled.
- An internal link crawl, and external-link `rel` attributes.
- A slow network (400 kbps / 400 ms), back/forward, and navigation interruption.

**Test bugs found and fixed while stabilizing the suite (product unaffected):**
- A hydration-timing race in the header tests.
- A Playwright-Firefox driver quirk: after a cross-document fragment navigation with JS disabled, `page.url()` comes back empty even though the page landed correctly. The screenshot evidence is in the session.

The live endpoint was exercised in two ways:
- The security audit probed it with curl: methods, origins, sizes, encodings, injection payloads and rate limits.
- QA made two real calls. A form-encoded post got 415. A UI submission showed the 503/429 fallback with the mailto link; the exact status wasn't recorded.

No `RESEND_API_KEY` is configured locally, so no email was sent. **The Resend sending path is covered only by unit tests with a mocked `fetch`, not end to end.**

**External links:**
- All 4 GitHub URLs return 200.
- LinkedIn returns 999, its standard response to automated clients, so check it by hand.

## 9. Remaining known limitations

**Need action from the owner:**
1. **Confirm the content marked "Confirm" in [`CONTENT_SOURCES.md`](CONTENT_SOURCES.md).**
   - Your contribution wording for Proving Ground, Task Triad and Agent Eval Harness. No commits in the public Agent Eval Harness repository are attributable to your known accounts.
   - The per-role stack tags.
   - The voice of the About copy.
   - Also check that Ethara is comfortable with the public descriptions of Proving Ground and Task Triad, which come from their private READMEs.
2. **Resolve the issue outside this repository** reported in the git-ignored `docs/research/OWNER_NOTES.md`. It's the one open High-severity item; it doesn't affect this site.
3. **Update the résumé PDF.** It links to a nonexistent repository (`llm-eval-harness`), states metrics that the public code doesn't support, and shows your phone number. The site serves the PDF as you supplied it.
4. ~~Squash git history before the first public push.~~ **Done:** the repository was published with a single fresh commit.
5. **Optional:** fix and re-run the Audio Deepfake notebook. It has typos that stop it from running, and an executed notebook would turn the prototype into evidence.

**Technical limitations and accepted trade-offs:**
- **Security:** the CSP allows inline scripts (static rendering, no nonces). The rate limiter is per instance and best-effort, and the contact endpoint's IP keys can be spoofed if hosted off Vercel.
- **Contact:** live email delivery needs a Resend API key and a verified sending domain. It is untested.
- **Testing scope:**
  - Browsers were tested with Playwright's Chromium, Firefox and WebKit builds, plus device emulation. No real iOS or Android hardware was used, and Edge wasn't tested separately (it is Chromium-based).
  - No manual screen-reader testing was done.
- **Performance:** the 130 KB font payload and render-blocking CSS were not optimized. Lighthouse ran on localhost, not on the production CDN.
- **SEO (minor):**
  - The manifest has no 192/512 PNG icons, so the site isn't installable as an app.
  - Case-study `<h1>`s are the project name only; the category sits in the kicker and the `<title>`.
  - Case-study OG image alt text is generic.
- **Deferred code-quality items** from the code review, none of which blocks release:
  - Broad CSS de-duplication (CR-23) and residual design-token drift (CR-25).
  - Extracting the canvas renderer for unit testing (CR-35).
  - Live reduced-motion change listeners in every island (CR-36).
  - An `import "server-only"` guard (CR-37).
  - No formatter configured (CR-39).

## 10. Production deployment instructions (Vercel)

1. Push to GitHub (done: `github.com/Abhirajq/abhiraj-portfolio`, published with a single fresh commit).
2. In Vercel, **Add New → Project**, import the repository and keep the Next.js preset. No build settings need changing.
3. Set these environment variables for Production:
   - `NEXT_PUBLIC_SITE_URL`: e.g. `https://abhiraj.dev`, or the `*.vercel.app` URL. Optional on Vercel, but recommended once there's a custom domain.
   - `RESEND_API_KEY`: from resend.com.
   - `CONTACT_FROM_EMAIL`: e.g. `Portfolio <hello@your-domain>`, on a domain verified in Resend.
   - `CONTACT_TO_EMAIL`: optional; defaults to the profile email.
4. Deploy. Then check:
   - `/` and the three `/work/*` pages.
   - `/work/anything-else` returns 404.
   - `/sitemap.xml` and `/robots.txt` contain the production URL.
   - `/opengraph-image` renders.
   - Response headers include the CSP with `upgrade-insecure-requests` and HSTS.
   - Send yourself a test message through the form.
5. Optional hardening: add a Vercel Firewall rate-limit rule for `/api/contact`, and connect a custom domain.
6. Re-run Lighthouse against the production URL and record the numbers.

**Self-hosting:** `NEXT_PUBLIC_SITE_URL=https://… npm run build && npm start` behind a TLS-terminating proxy. Make sure that proxy overwrites `X-Forwarded-For`; otherwise the contact rate limit can be bypassed.

---

## Addendum: visual objects (2026-11-26)

After the release review, the owner asked for more visual objects. Five were added; each depicts something from the work it sits beside (details in [`DESIGN.md`](DESIGN.md#visual-objects)):

1. **Task anatomy (Fig. 01)**, in About: an isometric exploded drawing of environment → rollout → verifier. It separates as you scroll.
2. **Project emblems**, in each case-study hero and the next-case block: a dial generated from the project's pipeline stages, with a distinct silhouette per project from a hash of its slug.
3. **Measuring tape**, between About and Work: a ruler band of the site's vocabulary that slides with scroll.
4. **Publication seal**, in Recognition: venue and date on a ring that turns with scroll.
5. **Signal scope**, in Contact: an oscilloscope that reacts while someone types a message, then settles.

These add no dependencies. Four of the five are server-rendered SVG; only the scope runs JavaScript, and only while active. Motion is scroll-driven or interaction-driven, so nothing loops while idle. Under reduced motion, or without scroll-timeline support, each object shows its finished state.

The same suites were re-run on this build:

| Check | Result |
| --- | --- |
| Unit tests | 105 / 105 passed |
| End-to-end, 6 projects | **708 passed, 0 failed, 78 skipped** |
| axe-core, 22 scans | **0 violations** |
| Motion audit (`tests/a11y/motion.mjs`) | 0 infinite animations on home and case pages in either motion mode, no flash-threshold frames, everything static under reduced motion |
| Lighthouse, 18 runs | **100 / 100 / 100 / 100 on every run**. Home LCP is 906 ms mobile (was 908) and 266 ms desktop (was 288). CLS 0. |
| Horizontal overflow | 0 px at 390 and 1440 wide (a 58 px bleed from the case emblem was found and clipped) |
