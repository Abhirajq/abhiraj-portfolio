# QA and adversarial testing report

Owner: independent QA agent. Date: 2026-11-26.

> **Update:** see [Regression round (e00376c)](#regression-round-e00376c) at the end. Of the original defects, QA-01…QA-10 are fixed and QA-11 and QA-12 are partly fixed. The fixes introduced four new defects: R8-01 (High), R8-02 (Medium), R8-03 (Medium) and R8-04 (Low).

**Build under test:** the production server on `http://localhost:3100`, built from commit `2df605c` (`.next/BUILD_ID` 18:58 local). Other agents edited `src/` after that build. Everything below describes the build that was actually served, and line numbers refer to `2df605c` (`git show 2df605c:<path>`), not the working tree. For the same reason, the suite asserts against a snapshot of the built content (`tests/e2e/content-snapshot/`, copied from `2df605c:src/content`) rather than the live `src/content`.

## Summary

- **As shipped:** Chromium and Firefox pass everything except tests that expose real defects. All three WebKit projects (desktop Safari, iPhone 14, iPad Pro 11) fail almost every test for one reason (QA-01): the CSP's `upgrade-insecure-requests` makes WebKit fetch every script, stylesheet and font from `https://localhost:3100`, so the page never gets CSS or hydrates.
- **With QA-01 neutralised in the test layer** (`QA_STRIP_UIR=1` removes that one directive from document responses), WebKit behaves like the other engines. It shows the same defects and no new WebKit-only bugs.
- **12 defects in total.** None is Critical. There are 2 High, 5 Medium, 4 Low and 1 Info, listed under [Defects](#defects). The only High server-side issue is QA-02: unknown `/work/*` URLs each write an entry into the route cache.
- **What works across every engine once it can load:**
  - navigation, skip link, header hide/show, and the mobile menu (open/close/Escape, focus return, focus trap);
  - the hero CTAs, the résumé PDF, and the simulation under 30 rapid Re-run clicks;
  - all three case studies: chapters, tabs with full keyboard support, back link and next-case chain;
  - the accordion, Experience toggles, and the skills matrix and list;
  - every contact-form state (validation and focus, 200, 422, 429, 5xx, network failure, double-submit protection, honeypot, copy-email);
  - reduced motion, the internal link crawl, external link `rel`, back/forward, and interrupted navigation;
  - slow network: h1 at 2.5 s, interactive at 7.8 s on 400 kbps / 400 ms RTT.

## Commands run

All commands were run from `c:\new_portfolio` with `CI` unset, so the webServer config reuses the running :3100 server. No build was run, and the server was neither stopped nor restarted.

| # | Command | Purpose |
| --- | --- | --- |
| 1 | `npx playwright test --reporter=list` | **Final run, as shipped**, all 6 projects (numbers below). |
| 2 | `QA_STRIP_UIR=1 npx playwright test --project=webkit --project=mobile-webkit --project=tablet --reporter=list` | WebKit family with QA-01 neutralised, to find anything QA-01 was hiding. |
| 3 | `QA_REAL_CONTACT=1 npx playwright test tests/e2e/contact.spec.ts -g "REAL endpoint" --project=chromium --reporter=list` | Real call 2 of 2 (see [Real endpoint calls](#real-endpoint-calls)). |
| 4 | `curl -i -X POST /api/contact -H "Origin: http://localhost:3100" -H "Content-Type: application/x-www-form-urlencoded" --data-urlencode ...` | Real call 1 of 2: what a native (no-JS) form post receives. |
| 5 | `curl -o /dev/null -w "%{http_code}" http://localhost:3100/work/qa-rand-<n>` (twice per slug) | Status of unknown slugs (QA-03). |

Earlier iterations (an initial full run, plus targeted runs with `--repeat-each=3` while fixing test bugs) are described under [Making the tests trustworthy](#making-the-tests-trustworthy).

### Results: final run, as shipped (command 1)

Copied from the run's output. Reporter total line: `306 failed · 69 skipped · 357 passed (19.0m)` (732 tests).

| Project | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| chromium | 110 | 9 | 3 |
| firefox | 109 | 8 | 5 |
| webkit | 16 | 101 | 5 |
| mobile-chromium | 94 | 8 | 20 |
| mobile-webkit | 14 | 87 | 21 |
| tablet | 14 | 93 | 15 |
| **total** | 357 | 306 | 69 |

Every failure in Chromium, Firefox and mobile-chromium maps to a defect below. The WebKit-family failures are QA-01, plus the same defects as the other engines in the few tests that don't need CSS or JS.

### Results: WebKit with QA-01 neutralised (command 2)

Reporter total line: `23 failed · 42 skipped · 301 passed (4.9m)` (366 tests).

| Project | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| webkit | 109 | 8 | 5 |
| mobile-webkit | 93 | 7 | 22 |
| tablet | 99 | 8 | 15 |
| **total** | 301 | 23 | 42 |

Every remaining WebKit failure is a defect Chromium and Firefox also show: QA-04, QA-06, QA-07, QA-08, QA-09, QA-10 and QA-11 everywhere, plus QA-05 in webkit and tablet. QA-03 isn't listed only because its test runs in the `chromium` project. No WebKit-only defect was found.

### Skips (by design)

- `REAL endpoint` is skipped unless `QA_REAL_CONTACT=1`, and runs in Chromium only.
- `never-requested unknown slug` runs in the `chromium` project only, because each run writes a cache entry (QA-02).
- Slow network uses CDP, so it runs in Chromium projects only.
- The desktop header-nav tests are skipped below md, where the nav is `display:none`.
- The skills matrix tests run at ≥1024 px and the skills list tests below 1024 px.
- The explicit-width overflow tests (320/375/768/1024/1440) run in the desktop projects. Device projects are checked at their native width with the menu open.
- `the page behind the open menu does not scroll` is skipped in mobile-webkit, because Playwright can't synthesize wheel input there.

## Test inventory

There are 122 tests per project (732 across 6 projects), all in `tests/e2e/`. Shared fixtures are in `helpers.ts`:

- `issues` collects console errors, uncaught page errors, failed subrequests and 4xx/5xx subresponses.
- `waitForHydration` waits until React has attached to a given element.
- `findHiddenText` flags text with effective opacity below 1 or glyphs pushed out of a `.line` mask.
- `findTextOutsideViewport` flags text line boxes past the viewport edge, including text clipped by `overflow: clip`.
- The opt-in `QA_STRIP_UIR` page fixture is the QA-01 workaround.

| File | Tests | What it proves |
| --- | ---: | --- |
| `navigation.spec.ts` | 21 | Each header nav link (5) lands on its section and gets `aria-current`, including from a case study. Header hides on scroll down, returns on scroll up, stays visible near the top, and must reveal itself when focus enters it. The skip link is the first Tab stop on `/` and on a case study, becomes visible, and focuses `<main>`. The mobile menu (390 px, every project) is a native modal `<dialog>`: Close and Escape both close it and return focus to Menu, each of the 5 links closes it and lands on its section, focus is trapped over 14 Tabs, the page behind doesn't scroll, and closing keeps the scroll position. |
| `hero.spec.ts` | 5 | There is a single h1 with name, role and headline. "See the work" goes to `#work`. Every résumé link has the same href, which returns 200, `application/pdf`, starts with `%PDF-` and is >10 KB. The simulation paints the canvas, Re-run restarts it and announces the result in the live region, and 30 rapid clicks (15 real plus 15 in a single task) leave a consistent readout with no errors. |
| `work.spec.ts` | 27 | The three featured rows have the right order, href, accessible name and description, and clicking each opens its case study. The earlier-work accordion toggles `aria-expanded` and `inert`, allows one panel at a time, works with Enter/Space, and collapsed panels are skipped by Tab. For each case study (×3): h1, title, meta, chapter list and order with sequential indices, sources and links; tabs by click (`aria-selected`, `tabindex`, `aria-labelledby`); keyboard (ArrowLeft/Right wrap, Home, End, focus follows, Tab to panel); "All work" returns to `#work`; "Next case study" lands at the top of the next page. The next-case chain wraps around. `/work/does-not-exist`, `/work/multimodal-rag` and `/work/audio-deepfake` give a 404 with h1, title, `noindex` and a working link home. A never-seen slug gets 404 on its first request, and a top-level unknown path gets 404. |
| `experience-skills.spec.ts` | 10 | For each role, "Show all N steps" reveals all N steps with the right text, the extras become opaque, it collapses from the keyboard, and focus stays on it. The skills matrix (≥1024 px) has one row per skill. Selecting Docker, C++ (résumé-only), RAG or Git updates the panel: name, "Used in N places" text, ordered evidence links with hrefs, and the screen-reader cell text. Roving focus works with ArrowUp/Down, Home and End, with a single tab stop. An evidence link navigates. The list view (<1024 px) shows every skill with its ordered evidence chips, and the table is hidden. |
| `contact.spec.ts` | 20 | Accessible names and `maxlength` are set. Empty submit shows three errors, focuses Name and sends nothing. Seven malformed emails are each rejected with focus on Email. Whitespace-only, 1-character and short-after-trim values are rejected. Errors appear on blur and clear while typing. Max lengths are enforced and a 5,000-character message is accepted. Emoji vs. the limit is checked. Mocked responses: 200 (success panel focused, JSON payload shape, "Send another" resets); `dblclick` plus triple Enter send exactly one request; 422 field errors are focused and input is kept; 429 shows its message and a mailto link; 503, 502, 500 with an HTML body, and network abort each show the email fallback, keep the message, and a retry succeeds. The honeypot is off-screen, `aria-hidden`, not tabbable, not in the accessibility tree, and still sent. Copy-email copies (verified via clipboard in Chromium) or falls back to selecting the text. Without JS, the `<noscript>` fallback is visible and a native submit is checked. One opt-in real call. Every test intercepts `/api/contact`, and the default response is a loud 599, so no test can reach the real endpoint by accident. |
| `cross-cutting.spec.ts` | 39 | **Console:** no errors, page errors or failed or 4xx/5xx subrequests on `/`, the 3 case studies and the 404. On desktop, the hero canvas, the cursor and the row previews are also driven with the pointer. **Overflow:** none on all 5 pages at 320, 375, 768, 1024 and 1440 px, nor at device width with the menu open, checking both `scrollWidth` and text past the viewport edge. **Reduced motion (5 pages):** every `[data-reveal]` is revealed without scrolling, no text is hidden, `scroll-behavior` is `auto`, Re-run completes instantly and the cursor ring stays off. **JS disabled (5 pages):** no hidden text in `main` or the footer, `main` and h1 exist, all experience steps show with no dead toggle, earlier-work details and every architecture stage are readable, links work (row → case → next → All work), and phones can reach sections. **Links:** a crawl of every same-origin href on 5 pages returns <400 and every `#fragment` exists; metadata routes (robots, sitemap, manifest, icon, og:image) respond; external links on 5 pages have `target=_blank` and `rel` with `noopener` and `noreferrer` (soft check: the "opens in a new tab" text). **Slow network:** 400 kbps / 400 ms RTT. **History:** back/forward with scroll restoration, accordion-state consistency and no errors; click then immediate Back; two case studies clicked 30 ms apart (the last one wins); "Next case study" spammed, then 7 back/forward steps 30 ms apart. Each scenario ends with a check that the h1 matches the URL, no view transition is stuck, and visible content is revealed. |

### Measured: slow network (Chromium, 400 kbps down/up, 400 ms RTT, `/`)

From the final run's output:

```
[chromium] slow network: h1 visible 2446 ms, styled 2479 ms, hydrated 7748 ms, load 8084 ms, 341 KB transferred
[mobile-chromium] slow network: h1 visible 2437 ms, styled 2460 ms, hydrated 7710 ms, load 7883 ms, 341 KB transferred
```

The 341 KB (encoded) needed to hydrate takes about 7 s at 400 kbps. The h1 is server-rendered and visible at about 2.5 s, before any JS.

### Real endpoint calls

I made exactly two unmocked calls, because the endpoint is rate-limited and shared with another auditor:

1. **curl, form-encoded** (what a no-JS browser sends): `HTTP/1.1 415 Unsupported Media Type`, `{"error":"unsupported_media_type"}`. This response is rejected before the rate limiter. The mocked no-JS test mirrors this response.
2. **Playwright, valid JSON submission through the UI** (Chromium, after waiting 3.5 s so the bot filter doesn't drop it). **Passed:** the endpoint answered 503 or 429, and the UI showed the matching fallback ("The form is unavailable right now. Email me at …" for 503, or the rate-limit text for 429) with a working `mailto:` link. The test accepts either code because the limiter is shared. The exact code was stored only as a test annotation, which the list reporter doesn't print. Rather than spend a third call, I made the test `console.log` the status for future runs. The 503 path itself is also covered by the mocked tests in every project.

## Making the tests trustworthy

Each failure was classified before it was accepted as a defect. These turned out to be **test bugs** and were fixed:

| Symptom | Cause | Fix |
| --- | --- | --- |
| Counter assertion got "Character count: 2,500 / 5,000" | The counter includes screen-reader-only text. | Substring match. |
| Matrix row cell-count found 0 | A `has:` locator was rooted at `table.matrix` inside a `tr`. | Root the inner locator at the page. |
| Crawl reported `/work/does-not-exist` as broken | Same-page `#main` and `#top` links were being fetched. | Same-page fragments only check the id. |
| `<noscript>` text "not found" with JS off | Playwright's text engine skips `<noscript>` (it does render: checked by measuring its box). | Locate it by CSS. |
| Last Experience step stayed at opacity 0 | It sat in the bottom 8% of the viewport, where reveals don't fire by design (`rootMargin: -8%`). | Scroll it to the center. |
| WebKit: toggle not focused after `.click()` | WebKit doesn't focus buttons on mouse click. | Collapse via the keyboard. |
| WebKit: header stayed hidden in the scroll-position test | Two instant `scrollTo`s landed in one animation frame. | Wait a frame between them. |
| Case-study text "stuck hidden" after interrupted navigation (mobile-chromium, tablet) | Measured element tops were at 93.7–97% of viewport height, inside the −8% band, and it happened on a plain page load too. By design, not a defect, so this candidate was **retracted**. | In-view checks only judge elements whose reveal host starts in the top 90% of the viewport. |
| WebKit: "Execution context was destroyed" in the history spam | `history.back()`/`forward()` called from separate `evaluate`s. | Schedule the whole sequence inside the page and add a same-site history entry first. |
| WebKit with the workaround: one `Fetch API cannot load …?_rsc=… due to access control checks` page error | The workaround's catch-all route also intercepted RSC fetches. | Intercept page URLs only. Re-ran 3× clean in all projects. |
| Imports broke or might drift | Other agents moved `nav` out of `src/lib/site.ts` and edited `src/content/projects.ts` after the build. | Nav inlined. Content pinned to `tests/e2e/content-snapshot/`. |
| Firefox, once: `write UNKNOWN` | Transient Windows pipe error in Playwright. | Not reproduced in later runs. |

After the fixes, the suspicious tests were re-run with `--repeat-each=3` in all 6 projects: 135 passed. The only 3 failures were the Experience test above, fixed and then 36/36 on re-run.

### Limits of this run

- Wheel scrolling can't be synthesized in mobile-webkit, so QA-05 there is unverified. It is likely the same as on the other engines.
- The clipboard was read back in Chromium only. Firefox and WebKit accept either "Copied" or the select-text fallback.
- Browser autofill can't be emulated. Chrome's address autofill may fill the off-screen `company` honeypot (it ignores `autocomplete="off"`), which would make the server silently drop a real visitor's message. This is a risk, not a verified defect.
- Code observation, not proven by a test: if Re-run is clicked before the idle callback fires, `init()` can run twice, because the idle `init` has no `started` guard (`TrajectoryField.tsx:377-384`). No error results, because the listeners are deduplicated.
- axe/accessibility scanning and Lighthouse are owned by other audits (`ACCESSIBILITY_SEO.md`, `PERFORMANCE.md`).

## Defects

Severity: **Critical** (site unusable for most visitors), **High** (a whole browser family or the server is affected, or an acceptance criterion is blocked), **Medium** (a requirement is broken for some visitors), **Low** (edge case or degraded fallback). Line numbers are for commit `2df605c`, the build served on :3100 (the working tree has since diverged).

| ID | Severity | Page / component | Reproduction | Expected | Actual | Suspected root cause |
| --- | --- | --- | --- | --- | --- | --- |
| QA-01 | High | All pages, WebKit (desktop Safari, iPhone, iPad projects) | Open `http://localhost:3100/` in any WebKit project. Test: `cross-cutting › console errors … none on /` (webkit). | Styles, fonts and scripts load; the page hydrates. | Every subresource is requested as `https://localhost:3100/...` and fails with `SSL connect error` (14 console errors on `/`). The page renders as raw unstyled HTML and never hydrates: no menu, form, tabs, accordion or simulation. The inline `js` class script still runs, but no stylesheet arrives to use it. This is why the WebKit projects fail almost every test as shipped. | `next.config.ts:25` adds `upgrade-insecure-requests` to the CSP of every production response. WebKit applies it to plain-HTTP localhost, unlike Chromium/Firefox. Harmless behind HTTPS, but it breaks the acceptance run (`next start` on http://localhost) and any HTTP-served preview. Send the directive only when the site is actually served over HTTPS (HSTS already covers upgrades). |
| QA-02 | High | `/work/[slug]` (server) | `curl /work/anything-1`, `/work/anything-2`, … then list `.next/server/route-cache/APP_PAGE/*/$/work/`. Test: `work › not found › a never-requested unknown slug…`. The route-cache assertion was added after the final run and executed on its own: one request wrote 9 files (`qa-fresh-….html`, `.meta`, `.segments/**`). | Unknown slugs are rejected without writing anything. | Every never-seen slug is rendered on demand and persisted as `.html`, `.meta` and `.segments`. At the time of writing, 30 slugs took 2.1 MB (about 70 KB each), including other auditors' probes such as `%3Cscript%3Ealert(1)%3C%2Fscript%3E`. This suite adds one per run. Unauthenticated GETs can grow the disk/ISR cache without bound (cost on Vercel, disk exhaustion when self-hosted). | `src/app/work/[slug]/page.tsx:18-20,58`: unknown params still render dynamically, and `notFound()` runs at request time. The 404 result is then cached per path. Reject unknown slugs before rendering (for example a `proxy.ts`/middleware allow-list built from `featuredProjects`, or `dynamicParams = false` if the Cache Components version supports it). |
| QA-03 | Medium | `/work/<unknown>` including the earlier-work slugs `/work/multimodal-rag`, `/work/audio-deepfake` | `curl -o /dev/null -w "%{http_code}" /work/qa-$RANDOM` twice. Test: `work › not found › a never-requested unknown slug answers 404 on the first request`. In the first suite run, `/work/audio-deepfake is a real 404 page` also failed because that slug had never been requested. | 404 on every request. | The first request returns **200** (soft 404) with the not-found UI and `noindex`. Only later requests return 404 (served from cache). | Same as QA-02: the shell streams with status 200 before `notFound()` resolves. |
| QA-04 | Medium | 404 page for `/work/*` | With JavaScript disabled, open `/work/does-not-exist`. Test: `JavaScript disabled › main content is visible (/work/does-not-exist)`. Also `curl /work/does-not-exist`. | Server-rendered 404 page (h1 "Task not found.", links home), as `/some-other-missing-page` already gets. | The cached 404 is an empty error shell (`<html id="__next_error__">`, empty `<body>`, no `<main>`, no `<title>`). The first-hit 200 body is just `<div hidden>`. The whole 404 UI exists only in the RSC payload, so it is blank without JS, until JS loads, and for non-JS crawlers. | Same route-level cause as QA-02/03. The not-found boundary of a dynamically resumed `[slug]` shell is client-rendered. |
| QA-05 | Medium | Mobile menu (`SiteHeader` dialog): chromium, firefox, mobile-chromium, and webkit/tablet with the QA-01 workaround | At 390×844, open Menu, then wheel/scroll over the menu. Test: `mobile menu › the page behind the open menu does not scroll`. | The page behind the modal menu does not move. | `window.scrollY` goes 0 → 900. After closing, the reader is somewhere else on the page. | `SiteHeader.tsx:62` `showModal()` alone does not lock document scroll. No scroll lock exists in `globals.css:390-401` (for example `html:has(dialog[open]) { overflow: hidden }` or `overscroll-behavior: contain` on a scrollable dialog). |
| QA-06 | Medium | Header hide-on-scroll (all browsers) | Scroll past 480 px so the header hides, put focus in `<main>`, press Shift+Tab. Test: `header hide on scroll › keyboard focus moving into the hidden header makes it visible`. | The header reappears when one of its controls gets focus (WCAG 2.2 SC 2.4.11 Focus Not Obscured). | In every project (the WebKit ones with the QA-01 workaround), focus lands on the header's Résumé link (or the Menu button on phones) while the header stays translated off-screen (focused element top = −54 px). | `SiteHeader.tsx:33` and `:84`: `data-hidden` depends only on scroll direction. Add `:focus-within` handling (for example `.site-header:focus-within { transform: none }`) or clear `hidden` on `focusin`. |
| QA-07 | Medium | Home › Earlier work accordion, no JavaScript | Disable JS and open `/`. Test: `JavaScript disabled › earlier-work project details are readable`. | Project summaries, pipeline, outcome and repository links are readable without JS, per the progressive-enhancement rule in ARCHITECTURE.md. | Both panels are server-rendered collapsed (`grid-template-rows: 0fr`) **and** `inert`, and the toggle buttons do nothing. The two projects' details and GitHub links cannot be reached. | `EarlierWork.tsx:46` (`inert={!isOpen}` in SSR) and `work.css:723`. Gate the collapse on `html.js` as `StepList` does, or use `<details>`. |
| QA-08 | Low | Contact form, native submit (no JS, or before hydration) | Disable JS, fill the form, submit. Test: `contact form without JavaScript › a native submit does not leave the visitor on a raw API response`. A real form-encoded POST was verified once with curl: `415 {"error":"unsupported_media_type"}`. | Either no native submission, or the endpoint accepts form posts and redirects back with a message. | The browser POSTs `application/x-www-form-urlencoded` to `/api/contact` and the visitor lands on a raw JSON 415 page. Their message is lost. The `<noscript>` note mitigates this; the pre-hydration window on 400 kbps is about 5 s. | `ContactForm.tsx:151-152` (`method="post" action="/api/contact"`) with `route.ts:69` accepting JSON only. |
| QA-09 | Low | Contact form, message counter and limit | Type or paste 3,000 emoji into Message. Test: `the 5,000-character limit counts emoji the way the counter does`. | A visitor can enter the advertised 5,000 characters, counted the same way the counter counts them. | The input stops at 2,500 emoji while the counter reads "2,500 / 5,000". | `ContactForm.tsx:231` `maxLength` counts UTF-16 code units. `validate.ts:38` `charCount` counts code points. |
| QA-10 | Low | Case study › Architecture tabs, no JavaScript | Disable JS, open `/work/proving-ground`. Test: `every architecture stage of a case study is readable`. | Every stage's description is in the HTML. | Only stage 01's detail is rendered. Stages 02-06 can't be read and the tabs are dead buttons. | `ArchitectureFlow.tsx:60`: only `steps[selected]` is rendered into the single tabpanel. |
| QA-11 | Low | Header on phones, no JavaScript | Disable JS, 390 px wide, tap Menu. Test: `small screens can still reach every section`. | Some way to reach sections (a fallback link or visible nav). | The Menu button is visible but does nothing, and the primary nav is `display:none` below md. | `SiteHeader.tsx:103` (`hidden md:block`) and `:135-144` (button only opens a dialog through JS). For example, render Menu as a link to an in-page list of section links until hydration, or show the nav links when `html:not(.js)`. |
| QA-12 | Info | All pages, Chromium | Open DevTools console. | No console noise. | Two warnings on every page: `Error with Permissions-Policy header: Unrecognized feature: 'interest-cohort'` and `'browsing-topics'`. These are warnings, not errors, so they don't violate the "no console errors" criterion. | `next.config.ts:35`: drop the two obsolete features. |

## Regression round (e00376c)

Date: 2026-11-26. **Build under test:** commit `e00376c` (HEAD `b9c7a4b` only untracks generated a11y output), built with `NEXT_PUBLIC_SITE_URL=http://localhost:3100` and served on :3100 (`.next/BUILD_ID` 20:23). No rebuild, no server restart, no `src/` edits. No real `/api/contact` calls this round: the two-call budget was used in round 1, and the form tests stay fully mocked. Line numbers below refer to `e00376c`.

### Command and results

`npx playwright test --reporter=list` (all 6 projects, `CI` unset, **no** `QA_STRIP_UIR`). Reporter total line: `32 failed · 78 skipped · 676 passed (9.5m)` (786 tests).

| Project | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| chromium | 120 | 8 | 3 |
| firefox | 118 | 7 | 6 |
| webkit | 119 | 6 | 6 |
| mobile-chromium | 106 | 4 | 21 |
| mobile-webkit | 104 | 3 | 24 |
| tablet | 109 | 4 | 18 |
| **total** | 676 | 32 | 78 |

Compare round 1 as shipped: webkit 16 / mobile-webkit 14 / tablet 14 passed. WebKit now loads and hydrates without any workaround. There are 131 tests per project: 9 new and 122 updated.

Every one of the 32 failures maps to a defect below. No failure is unexplained, and none is a test bug:

| Defect | chromium | firefox | webkit | mobile-chromium | mobile-webkit | tablet |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| R8-01 in-page nav lands off-target (header and menu "Skills"/"Contact") | 4 | 4 | 3 | 2 | 2 | 3 |
| R8-02 slow hydration leaves the page in no-JS mode with inert panels | 1 | – | – | 1 | – | – |
| R8-03 reflow at 320/375 px (expanded earlier-work panel) | 2 | 2 | 2 | – | – | – |
| R8-04 dead Menu button visible without JS (QA-11 residual) | 1 | 1 | 1 | 1 | 1 | 1 |
| **Total** | 8 | 7 | 6 | 4 | 3 | 4 |

The dashes mean the test doesn't run there or passes there. The slow-network tests are Chromium-only. The explicit-width overflow tests run in the desktop projects, and the device-width overflow check passes. In webkit, header "Contact" and in tablet, header "Skills" happened to land within the tolerance. Their menu-link counterparts at 390 px still fail.

### Re-verification of QA-01…QA-12

| ID | Status | Evidence |
| --- | --- | --- |
| QA-01 | **Fixed** | `curl -D -` on :3100: the CSP no longer contains `upgrade-insecure-requests` (it is now added only when the site URL is https, `next.config.ts:23,45`). All three WebKit projects load CSS/JS and hydrate with no workaround; the console test on `/` and the case studies pass in webkit, mobile-webkit and tablet. *Residual risk:* a build made with an https `NEXT_PUBLIC_SITE_URL` but served over plain http (for example a local `next start` of a production-configured build) would bring the WebKit failure back. |
| QA-02 | **Fixed** | `src/proxy.ts` rewrites unknown slugs before rendering. Test `a never-requested unknown slug…` passes, including its route-cache assertion: 0 files were written for the fresh slug. After dozens of unknown-slug requests, `.next/server/route-cache/…/$/work/` holds only `agent-eval-harness`, `proving-ground` and `task-triad`. |
| QA-03 | **Fixed** | Two fresh random slugs each returned `404` on both the first and the second `curl`. The test passes in chromium. |
| QA-04 | **Fixed** | New test `unknown /work/* slugs get a full server-rendered 404 document on the first request`. A fresh slug, `multimodal-rag`, `Proving Ground` (case variant) and `proving-ground%2Fx` all return 404 with `<html lang="en">`, `<title>Not found · …</title>`, `<main id="main">` and the h1 text in the HTML, and no `__next_error__` shell. With JS disabled, `/work/does-not-exist` shows `main` and the h1 in every project. |
| QA-05 | **Fixed** | `mobile menu › the page behind the open menu does not scroll` passes in chromium, firefox, webkit and mobile-chromium (`html:has(.site-menu[open]) { overflow: hidden }`). It can't be exercised in mobile-webkit or tablet, because Playwright has no wheel input for mobile WebKit. |
| QA-06 | **Fixed** | The header reappears when a control inside it receives focus (`onFocus`, `SiteHeader.tsx:125`). Passes in all 6 projects. In desktop WebKit and the tablet, Shift+Tab skips links, so the test focuses the header link directly. |
| QA-07 | **Fixed (no-JS)** | With JS disabled, both earlier-work panels are open and not `inert`, and the summary and "… repository" link are visible, in every project. A related new defect when hydration is *slow* is R8-02. |
| QA-08 | **Fixed** | Submit is `disabled` until hydration (new test holds the JS chunks back for 2 s: disabled, then enabled). Without JS the button stays disabled, Enter in a field sends no POST, and the URL and typed values are kept. |
| QA-09 | **Fixed** | 6,000 emoji typed → 5,000 accepted and the counter reads "5,000 / 5,000". Over-limit name (150) and message (5,001) are rejected with code-point messages ("Name must be 100 characters or fewer.", "Message must be 5,000 characters or fewer.") and focus goes to Name. Exactly-at-limit values are sent. |
| QA-10 | **Fixed** | With JS disabled, the dead tablist is hidden and `.arch-static` lists all 6 stages of `/work/proving-ground`. |
| QA-11 | **Partially fixed** | Without JS, the footer's new `nav[aria-label="Footer"]` lists all 5 sections and its links work (Experience tested). But the dead **Menu button is still visible** in every project: `html:not(.js) .menu-button { display: none }` sits in `@layer components` (`globals.css:272,403`), and the `.btn` utility's `display: inline-flex` (`@utility btn`, `globals.css:177`) wins on layer order. Tracked as R8-04. |
| QA-12 | **Partially fixed** | `interest-cohort` was removed, but `Permissions-Policy` still lists `browsing-topics`. Chromium logs `Error with Permissions-Policy header: Unrecognized feature: 'browsing-topics'.` on every page (a warning, not an error). Firefox and WebKit are silent. |

### New defects found in this round

| ID | Severity | Page / component | Reproduction | Expected | Actual | Suspected root cause |
| --- | --- | --- | --- | --- | --- | --- |
| R8-01 | **High** | Home: in-page navigation to Skills and Contact from the header nav, mobile menu and footer index (likely also `/#recognition` from the skills panel) | On `/` at 1280×720, click header "Skills". Tests: `header navigation › "Skills"/"Contact" lands on …` and `mobile menu › link "Skills"/"Contact" …` fail in every engine. | The section's top lands just under the header (~84 px), and focus moves to its heading. | Measured after scrolling settled. Desktop (Chromium and Firefox): `#skills` top at **704 px** of a 720 px viewport, `#contact` at **624 px**. Pixel 7: `#skills` at **1,742 px** and `#contact` at **4,522 px**, i.e. well below the screen. Focus moves to the off-screen heading. A second jump lands correctly at 84 px. `#experience` is fine (84 px). | `sections.css:507-510` gives Experience, Skills, Recognition and Contact `.defer-render { content-visibility: auto; contain-intrinsic-size: auto 1400px }`. The scroll target is computed with 1,400 px placeholders, then the skipped sections render at their real height (Experience 2,277 px desktop / 3,219 px mobile, Skills 2,265 / 4,341 px) and push the target down after the scroll has ended. Fix: don't defer sections that are anchor targets or that precede them, or re-scroll after `contentvisibilityautostatechange` / layout settles, or size the placeholders realistically. |
| R8-02 | **Medium** | Reveal failsafe vs slow hydration: Earlier work (and every `html.js` contract) | Chromium at 400 kbps / 400 ms RTT, 390 px wide. Load `/`; hydration finishes at about 8.1 s. Test: `slow network › … when hydration is slower than the 3.5 s reveal failsafe …` (chromium, mobile-chromium). | Once the app hydrates, the page behaves like the JS version: panels collapsed and toggleable, or open and interactive. | The inline failsafe removed `js` at 3.5 s and nothing restores it: `<html>` ends with `reveal-ready` but no `js`. The earlier-work panel is **1,471 px tall and visible but `inert`** (its text can't be selected and its repository link can't be focused or clicked), and the toggle is `display: none`. | `layout.tsx:58-63` drops `js` if `reveal-ready` isn't set within 3.5 s. `RevealObserver.tsx:21` adds only `reveal-ready` and never re-adds `js`. `Disclosure.tsx:45` sets `inert={!expanded}` after hydration, while the collapse CSS (`work.css:758`) and toggle CSS (`work.css:729`) are gated on `html.js`. Fix: have `RevealObserver` re-add `js` on mount, or make the failsafe add a separate class that only un-hides `[data-reveal]`. Note that fixing R8-04 by unlayering the menu rule would also hide the mobile Menu button for these visitors, unless this is fixed first. |
| R8-03 | **Medium** | Home › Earlier work (expanded), ≤375 px | At 320×800, open both earlier-work panels. Tests: `no horizontal overflow › at 320px` and `at 375px` (chromium, firefox, webkit; panels are now expanded before measuring). Screenshot at 320 px shows the button reading "AUDIO DEEPFAKE DETECTION REPOSITO". | Content reflows at 320 CSS px (WCAG 1.4.10). | The "Audio Deepfake Detection repository ↗" button is 361 px wide (16→377 px) and forces the panel's content wider than the viewport. The summary, pipeline detail, Outcome and Challenge text run to 322–363 px and are clipped by `body { overflow-x: clip }`. At 375 px the Challenge line overflows by 1 px. `scrollWidth` doesn't show it, because of the clip. | `projects.ts` link labels grew from "Repository" to "<title> repository". `EarlierWork.tsx:53` renders them with `.btn`, which is `white-space: nowrap` (`globals.css:177`). Allow wrapping (`whitespace-normal`, `max-width: 100%`) for these buttons. |
| R8-04 | Low | Header on phones, no JavaScript (QA-11 residual) | Disable JS, 390 px wide. Test: `JavaScript disabled › small screens can still reach every section` (soft assertion; the footer part passes). | The dead Menu button is hidden. | It is visible and does nothing. | Layer order, described under QA-11. |

### Checked with no regressions found

- **Console:** no console errors, page errors or failed subrequests on `/`, the three case studies or the 404, in any project.
- **Overflow:** none at 768, 1024 or 1440 px, nor at each device's native width with the menu open.
- **Reduced motion:** all content is visible without scrolling, the simulation draws a static frame, the Pause button is not rendered, and the cursor ring stays off.
- **No JS:** main content and the footer are fully visible on all 5 pages. All experience steps show with no dead toggle. Links work: row → case → next → All work.
- **Keyboard:**
  - the skip link and focus trap in the menu;
  - tabs with Arrow/Home/End;
  - the matrix's roving focus;
  - the experience toggle collapses from the keyboard and keeps focus;
  - disclosure Enter/Space.
- **History:**
  - back/forward with scroll restoration and consistent disclosure state;
  - click then immediate Back;
  - two case studies clicked 30 ms apart;
  - "Next" spammed, then 7 back/forward steps.
- **Links:** the internal crawl (all <400, every fragment exists), metadata routes, and external links with `target=_blank` plus `rel=noopener noreferrer`.
- **Slow network (400 kbps / 400 ms):** h1 visible at 2.5–2.8 s and hydrated at about 7.8 s (338 KB). The page becomes usable, but see R8-02.

### Intended behavior changes verified (tests updated, not regressions)

- **Stretched links:** row and next-case links are named by the title alone, with no `aria-label` and the tagline as the description. Clicking the tagline area by coordinates still navigates, both on the row and on the next-case block (new tests).
- **Honeypot:** the field is `website`; `company` no longer exists. It is hidden from assistive tech, not tabbable, `autocomplete="off"`, and sent as `website`.
- **Form limits:** the submit button is disabled until hydration. `maxlength` is 200 for name and 10,000 for message.
- **Header:**
  - The 12 px directional threshold is verified (8 px up stays hidden, 30 px shows, 8 px down stays shown).
  - The header shows on focus.
  - In-page nav and mobile-menu links move focus into the target section. This passes for About, Work and Experience; Skills and Contact are R8-01.
- **Simulation:**
  - Pause works and toggles `aria-pressed`.
  - While paused, the canvas is pixel-identical over 900 ms; resuming finishes the run.
  - Automatic re-runs stop after 3 runs, with no fourth run 10 s later.
- **Route changes:** they land at `scrollY < 5`.
- **Title morph:** row → case study animates `::view-transition-group(project-title-proving-ground)` in Chromium and WebKit. "All work" back, then Back/Forward, end with no active view transition and no console errors. Firefox exposes `startViewTransition`, but its pseudo-element animations aren't listed by `document.getAnimations()`, so the morph is recorded as not observable there.
- **Earlier work:** the items are now independent disclosures, so several can be open at once (it was single-open before). `aria-expanded` and `inert` stay consistent.
- **Content:** the snapshot was refreshed from `e00376c:src/content` (now including `copy.ts`), and `nav` is imported from `@/lib/nav`.

### Corrections to round 1

- **QA-05:** I listed it for the tablet. That failure was actually Playwright's `Mouse wheel is not supported in mobile WebKit`, so it was not reproduced there. Desktop WebKit did genuinely scroll 0 → 900.
- **QA-06:** I listed it for desktop WebKit and the tablet. Those runs stopped at the precondition: WebKit doesn't Tab to links, and the header's controls are links at ≥640 px. It did genuinely reproduce in mobile-webkit, where the Menu control is a button. The test now falls back to focusing the link directly in WebKit.
- In both cases the skip/fallback conditions were fixed this round: mobile-WebKit detection now uses the `browserName` fixture, because device descriptors set only `defaultBrowserType`.

### Test-maintenance notes for this round

- **Fixed test bugs:**
  - Repository link names are matched case-insensitively.
  - Disabled controls are excluded from the hidden-text check (the dimmed submit button without JS is intentional).
  - The overflow test expands earlier-work panels by id rather than by shifting `.all()` indices.
- **Longer budgets:** the WebKit console test on `/`, the 7-email validation loop and the no-JS link walk now get 90 s. They took 33–50 s under 8-worker load in round 1 too, and all pass in isolation (WebKit 38.9 s / 18.4 s with one worker), so this is not a regression.
