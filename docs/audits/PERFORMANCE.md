# Performance audit

Independent performance audit of the portfolio. Everything below was measured against the production server
already running at `http://localhost:3100` (`next start`, build `.next/BUILD_ID` written 2026-11-26 18:58, matching
HEAD `2df605c`). No source, config or build was changed. Raw reports, scripts and result files are in `.lighthouse/`
(git-ignored).

File and line references point at HEAD `2df605c`. Other agents were editing the working tree during the audit, but
none of the files cited here changed in a way that moves the cited lines.

## Summary

| | Home `/` mobile | Home `/` desktop | `/work/proving-ground` mobile | `/work/proving-ground` desktop |
|---|---|---|---|---|
| Lighthouse Performance (median, range) | **99** (93–100) | **100** (100–100) | **100** (96–100) | **100** (100–100) |
| LCP (Lighthouse) | 909 ms | 293 ms | 906 ms | 646 ms |
| LCP, CPU 4× + slow 4G applied (Playwright) | 2,176 ms | n/a | 1,984 ms | 3,952 ms (1350×940) |
| TBT (Lighthouse) | 103 ms | 0 ms | 64 ms | 0 ms |
| CLS | 0 | 0 | 0 | 0 |

The lab scores are close to perfect, but they hide five problems that the measurements below make visible:

1. **The skill matrix is the worst interaction on the site (desktop only).** Every cell hover re-renders roughly 300
   table cells in React and starts 70–100 opacity transitions. Each transition fires 3–4 DOM events, and every one of
   those events reaches React's root listener. Clicking a row takes 52 ms to the next paint at 1× CPU and 129 ms at 2×.
   At 4× the next paint takes 1.8 s.
2. **Load-time style and layout of the 2,150-element home DOM is the biggest main-thread cost.** On throttled mobile,
   first paint is limited by CPU work, not by the network. Adding `content-visibility: auto` to the sections below the
   fold cut FCP by 27% in a what-if test.
3. **The LCP numbers are optimistic.** On home, LCP fires on a 986 px² sliver of the clipped word "verified.". The
   headline is only readable about 650 ms later. On the desktop case study, LCP is a paragraph that stays at opacity 0
   until JS hydrates. It lands 0.75 s after FCP unthrottled and 2.1 s after FCP when throttled.
4. **Fonts are 38% of page weight (130.6 KB), and the `wdth` axis accounts for 55 KB of that.** Instancing and
   subsetting saves 29–62 KB with the width axis kept intact.
5. **Infinite CSS loops keep running while invisible.** These are the preview panel, collapsed accordions and the live
   pulse. They add about 35% to main-thread work during canvas frames.

The canvas itself is cheap and correctly managed. It pauses when off-screen and when the tab is hidden, it resumes,
and it doesn't leak memory.

---

## 0. Environment and limitations

| Item | Value |
|---|---|
| Machine | Intel i7-11800H (8C/16T), 16 GB RAM, Windows 11 Home 10.0.26200 |
| Browser | Playwright Chromium 159.0.8154.6 (`chromium-1255`), `--headless=new`, real GPU (DXGI swap chain present in traces) |
| Lighthouse | 13.6.0 (CPU benchmarkIndex 2,919–3,522 across runs) |
| Node | 24.16.0 |
| Server | `next start` on :3100, HTTP/1.1, **gzip only** (no brotli, no zstd), no TLS, no CDN |

**Limitations. Read these before using any number.**

- **Localhost.** There is no CDN, TLS or HTTP/2, and RTT is about 0. Lighthouse's default mobile mode uses *simulated*
  throttling (Lantern). It loads the page unthrottled and models the timings. Lantern gave a bimodal LCP: 2 of 3 runs
  reported ≈906 ms and 1 run reported 3,158 ms (home) or 2,856 ms (proving-ground). In every run the *observed* LCP was the same
  element at the same time (129–193 ms). The outliers are a simulation artifact: the async scripts raced first paint on
  localhost and were pulled into the LCP dependency graph.
- **Applied throttling.** For the "applied" numbers I used Playwright with CDP CPU throttling (`setCPUThrottlingRate 4`)
  and DevTools network conditions equal to Lighthouse's slow 4G (562.5 ms request latency, 1,474.56 kbps down, 675 kbps
  up). 4× throttling on a fast desktop CPU is only an approximation of a mid-tier phone.
- **Event Timing granularity.** Event Timing durations are rounded to 8 ms. Headless presentation adds a floor of about
  32 ms on desktop and 32–40 ms with mobile emulation. Because of this, I also report a precise probe for each
  interaction: handler time is measured from a window capture listener to a window bubble listener, and "next paint" is
  approximated as rAF followed by `setTimeout(0)` after `event.timeStamp`.
- **Background tabs in headless.** Headless Chromium does not flip `document.visibilityState` for background tabs; it
  only throttles rAF. To test the component's own `visibilitychange` path, I spoofed `document.hidden`.
- **Sequential runs.** Every Lighthouse run and Playwright measurement ran sequentially, never in parallel.

---

## 1. Lighthouse (3 runs each, median and range)

Command, per run and per form factor:

```bash
# npx -y lighthouse@13.6.0 failed: npm E404 on @sentry/opentelemetry-11.19.0.tgz (a transitive dependency).
# Same version installed in a scratch dir instead, with overrides {"@sentry/node":"11.18.0"}:
#   package.json: {"dependencies":{"lighthouse":"13.6.0"},"overrides":{"@sentry/node":"11.18.0"}}; npm install
CHROME="C:/Users/Abhiraj/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe"
node <lh>/cli/index.js http://localhost:3100/ --chrome-path="$CHROME" --chrome-flags="--headless=new" \
  --output=json --output-path=.lighthouse/home-mobile-1.json --quiet
node <lh>/cli/index.js http://localhost:3100/ --chrome-path="$CHROME" --chrome-flags="--headless=new" \
  --preset=desktop --output=json --output-path=.lighthouse/home-desktop-1.json --quiet
# The same for http://localhost:3100/work/proving-ground. Loop: .lighthouse/runtime/scripts/run-lh.sh
# Summaries: node .lighthouse/runtime/scripts/lh-summary.mjs ; node .lighthouse/runtime/scripts/lh-detail.mjs <report>
```

### 1.1 Scores and metrics

| Route / preset | Perf | A11y | BP | SEO | FCP ms | LCP ms | TBT ms | CLS | SI ms |
|---|---|---|---|---|---|---|---|---|---|
| `/` mobile | 99 (93–100) | 97 | 100 | 100 | 908 (906–909) | 909 (906–3,158) | 103 (35–105) | 0 | 1,150 (1,090–1,173) |
| `/` desktop | 100 (100–100) | 97 | 100 | 100 | 293 (272–294) | 293 (272–294) | 0 | 0 | 483 (450–489) |
| `/work/proving-ground` mobile | 100 (96–100) | 97 | 100 | 100 | 906 (905–906) | 906 (905–2,856) | 64 (62–65) | 0 | 906 (905–906) |
| `/work/proving-ground` desktop | 100 (100–100) | 97 | 100 | 100 | 246 (245–247) | 646 (645–647) | 0 | 0 | 246 (245–247) |

Observed metrics (unthrottled trace inside the median Lighthouse run):

| Route / preset | Observed FCP | Observed LCP | Last visual change |
|---|---|---|---|
| `/` mobile | 173 ms | 173 ms | 2,488 ms |
| `/` desktop | 276 ms | 276 ms | 2,615 ms |
| `/work/proving-ground` mobile | 129 ms | 129 ms | 1,315 ms |
| `/work/proving-ground` desktop | 117 ms | **884 ms** | 1,314 ms |

**LCP element**

| Route / preset | LCP element | Notes |
|---|---|---|
| `/` mobile and desktop | `h1#hero-heading > span.hero-title > span.line > span`, the word "verified." | Element render delay 167–270 ms (see §4) |
| `/work/proving-ground` mobile | `h1.case-title` ("Proving Ground") | |
| `/work/proving-ground` desktop | `p.case-summary[data-reveal]` | Element render delay 879 ms: the element waits for JS to reveal it (see §4.3) |

### 1.2 Opportunities and diagnostics (median runs)

| Audit | `/` mobile | `/` desktop | proving-ground mobile | proving-ground desktop |
|---|---|---|---|---|
| Render-blocking CSS (`1vi3jihd65tso.css`, 15.1 KB transfer) | est. 120 ms | ~0 | est. 210 ms | est. 60 ms |
| Unused JS (all of it in `01t2i9pe5vz2-.js`, the React DOM chunk) | 27 KiB (38%) | 28 KiB | 29 KiB | 29 KiB |
| Legacy JS (Next `polyfill-module`: `Array.prototype.at`, `flat`, …) | 14 KiB | 14 KiB | 14 KiB | 14 KiB |
| Non-composited animation | `hero-rise-open`: "Unsupported CSS Property: font-stretch" | same | n/a | n/a |
| Long tasks (simulated) | 164–195 ms @ ~0.8 s (document), 119–122 ms @ ~3.0 s (`01t2i9pe5vz2-.js`) | 55–63 ms | 112–115 ms (React), 70–93 ms (document) | none |
| Main-thread breakdown (simulated) | **style+layout 679–708 ms**, other 515–534, script eval 411–442, paint 115–124 | style+layout 236–317 ms, script 109–118 | style+layout 243–255, script 228–238 | ~64 / ~57 |
| JS bootup (total / scripting) | `3n7dpkptn32y_.js` 575–624 / 96–103 ms; `01t2i9pe5vz2-.js` 360–398 / 266–293 ms | 195–254 / 28–37 | `01t2i9pe5vz2-.js` 215–229 / 178–187 | 56–61 / 44–48 |
| Max potential FID | 160 ms | 30 ms | 115 ms | 28 ms |
| DOM elements | 2,150 | 2,144 | 295 | 295 |
| Total byte weight | 345 KiB (353,628 B), 16 requests | same | 343 KiB (351,315 B), 18 requests | same |
| Passed | font-display, cache TTL, duplicated JS, forced reflow, CLS culprits, image delivery, document latency, third parties | | | |

Accessibility is 97 on every page. The two failing audits are `color-contrast` (the `aria-hidden` footer wordmark) and
`label-content-name-mismatch` (the header logo link). These are listed for reference only; they are out of scope here.

---

## 2. Bundle, CSS and fonts

### 2.1 Bytes per route (Lighthouse network records, transfer sizes including headers)

| Type | `/` | `/work/proving-ground` |
|---|---|---|
| Document (HTML) | 30,902 (206,268 raw) | 14,123 (60,302 raw) |
| Fonts (2 preloaded woff2) | 132,561 | 132,561 |
| CSS (1 file, render-blocking) | 15,148 (66,692 raw) | 15,148 |
| JS | 170,900 (9 files) | 158,147 critical (8 files) + 14,831 prefetched home chunks |
| Fetch (RSC prefetch) | 1,393 | 13,781 (`/?_rsc=` prefetch of home, 12,388) |
| Manifest + icon | 2,724 | 2,724 |
| **Total** | **353,628** | **351,315** |

The `noModule` polyfill chunk (`0cz1d0mv5g_q7.js`, 112.6 KB) is never requested by modern Chromium. On the home
route, app-owned JS is 28.2 KB transfer (16.5%) and framework JS is 142.7 KB (83.5%).

### 2.2 Chunks (`.next/static/chunks`)

The transfer column comes from Lighthouse (the server's gzip). gzip-9 and brotli-11 were computed locally with
`node .lighthouse/runtime/scripts/sizes.mjs .next/static/chunks`.

| Chunk | Raw | Transfer | gzip-9 | br-11 | Contents (module inspection) | Loaded on |
|---|---|---|---|---|---|---|
| `01t2i9pe5vz2-.js` | 229,318 | 72,918 | 71,616 | 61,318 | react-dom client (one 203 KB module), Next bootstrap and hydrate, `polyfill-module` | all |
| `2fuxlcqleg9x-.js` | 169,875 | 47,726 | 46,483 | 39,418 | Next app-router runtime (router reducer, segment cache, prefetch), RSC client (24 KB) | all |
| `0cz1d0mv5g_q7.js` | 112,594 | not requested | 39,520 | 35,158 | legacy polyfills, `noModule` | none (modern) |
| `3n7dpkptn32y_.js` | 32,922 | 12,441 | 11,338 | 10,094 | home client islands: TrajectoryField + engine 9.4 KB, SkillMatrix + skills data 9.1 KB, ContactForm + validate 7.3 KB, EarlierWork/Tag 2.3 KB, PreviewHost 1.9 KB, CopyEmail 1.1 KB, Magnetic 1.0 KB | `/` (prefetched on case pages) |
| `0yzxem75bbvbv.js` | 32,322 | 13,413 | 12,320 | 10,489 | root-layout islands: **SiteHeader module 21.7 KB, of which 17.4 KB is dead `projects`/`roles` data** (see P-06), next/link 3.2 KB, Cursor 1.6 KB, RevealObserver 0.7 KB | all |
| `3mwm0pfu8c8me.js` | 29,913 | 8,819 | 7,712 | 6,814 | React core and JSX runtime, navigation hooks, error boundaries | all |
| `0wj0noag-9_fs.js` | 14,262 | 4,692 | 3,602 | 3,231 | layout router and boundaries | all |
| `turbopack-077hmtqrhcoji.js` | 11,199 | 5,443 | 4,354 | 3,892 | Turbopack runtime | all |
| `310vm2bl3xxpt.js` | 5,364 | 3,058 | 1,969 | 1,665 | global-error/overlay styles | all |
| `05pauwvwzcmho.js` | 3,651 | 2,390 | 1,301 | 1,158 | StepList + ArchitectureFlow | `/` |
| `1obairtkd4wad.js` | 2,706 | 2,078 | 991 | 875 | ArchitectureFlow | case pages |
| `1vi3jihd65tso.css` | 66,692 | 15,148 | 14,029 | 12,364 | Tailwind 4 plus all four area stylesheets and `@font-face` rules | all |

**Are the client components small enough?** Yes, with one exception. The largest app island is TrajectoryField at
9.4 KB raw / 4.3 KB gzip. The exception is the layout chunk: SiteHeader imports `profile` from the `@/content` barrel,
so the full `projects` array (plus `roles`) is bundled for every route. The data is dead: the bundle keeps
`i.filter(e=>"featured"===e.tier)` only for its side-effect-free result. It measures 17,385 B raw, 6,513 B gzip and
5,345 B br.

**Duplicate code.** Lighthouse `duplicated-javascript-insight` passes. No duplicate modules turned up in the chunks.

### 2.3 Coverage (Playwright `page.coverage`, load + 4 s idle)

Command: `node .lighthouse/runtime/scripts/coverage.mjs`

| Route / viewport | JS total | JS unused | CSS total | CSS unused |
|---|---|---|---|---|
| `/` desktop 1440×900 | 528,737 B | 54.0% | 66,690 B | 30.1% |
| `/` mobile 412×823 | 528,737 B | 54.2% | 66,690 B | 40.5% |
| `/work/proving-ground` desktop | 531,443 B | 58.9% | 66,690 B | 50.4% |
| `/work/proving-ground` mobile | 531,443 B | 59.1% | 66,690 B | 53.1% |

Unused JS by chunk on home: `01t2i9pe5vz2-.js` 62.7%, `2fuxlcqleg9x-.js` 56.2%, `3mwm0pfu8c8me.js` 51.4%,
`3n7dpkptn32y_.js` 25.1%, `0yzxem75bbvbv.js` 17.8%. The dead content data counts as "used" because the array literal
executes when the module is evaluated.

On case pages, `3n7dpkptn32y_.js` (99.6% unused) and `05pauwvwzcmho.js` (97.4% unused) are prefetched home-route
chunks, not part of the critical path.

### 2.4 Fonts

| File | Bytes | What | Preloaded |
|---|---|---|---|
| `db545dba463279ae-s.p.*.woff2` | 90,096 | Archivo latin, `wght 100–900 × wdth 62–125` (302 glyphs, gvar = 162 KB uncompressed) | yes (`Link` header and `<link>`), High priority |
| `53897e768d329f66-s.p.*.woff2` | 40,480 | JetBrains Mono latin, `wght 100–800` (394 glyphs) | yes, High priority |
| 7 other subsets (latin-ext, vietnamese, cyrillic, greek) | 2,020–85,856 each | `unicode-range` only | **never requested** on any measured page |

- **`font-display: swap`** on both families, with next/font metric fallbacks: "Archivo Fallback" is Arial with
  `size-adjust 98.7%`, and "JetBrains Mono Fallback" is Arial with `size-adjust 134.59%`.
- **No CLS from fonts.** CLS was 0 in all 12 Lighthouse runs and in all Playwright runs (maximum 0.00025, on one
  throttled proving-ground run).
- **No swap is visible under throttling.** In the slow-4G runs, fonts finish at 1.70 s (mono) and 1.97–1.99 s (Archivo),
  before FCP at 2.06–2.31 s, because FCP is CPU-bound (§4).
- **The preloads compete with the render-blocking CSS.** All 13 requests start at 605–647 ms. The 14 KB CSS file does
  not finish until 1,447–1,466 ms because it shares bandwidth with 130 KB of fonts and 160 KB of async JS (§4.2).

**Does the `wdth` axis add weight?** Yes. It adds 55 KB, which is 158% of the weight-only file. I fetched both variants
from the Google Fonts CSS2 API with a Chrome user agent:

| Archivo latin variant (Google Fonts) | Bytes |
|---|---|
| `wght@100..900` only | 34,928 |
| `wdth,wght@62..125,100..900` (what next/font ships) | 90,104 |
| `wdth,wght@62..125,500..800` | 90,104 (Google serves the same file; requesting a narrower range has no effect) |

**Making the fonts cheaper without dropping the axis.** I measured these with fontTools 4.59.2
(`.lighthouse/runtime/scripts/fontexp.py`, `fontexp2.py`). The site uses weights 400–800 for Archivo, 400 and 500 for
JetBrains Mono, and `font-stretch` from 64% to 125%.

| Variant | Archivo | JetBrains Mono | Total | Δ vs shipped |
|---|---|---|---|---|
| Shipped | 90,096 | 40,480 | 130,576 | n/a |
| Keep axes, subset to the 99 characters used on the site | 51,800 | 27,604 | 79,404 | −51,172 |
| Instance `wght` (400–800 and 400–500), full `wdth`, safe subset (Basic Latin + Latin-1 + used punctuation, 206 characters) | 74,760 | 26,924 | 101,684 | −28,892 (−22%) |
| Same instancing, tight subset (99 characters) | 48,560 | 19,996 | 68,556 | −62,020 (−47%) |

---

## 3. Runtime (home, Playwright + CDP)

Scripts: `.lighthouse/runtime/scripts/canvas.mjs desktop|mobile4x`, `trace-sum.mjs <trace>`, `whatif.mjs gpu`.
Instrumentation (`instrument.js`, injected before page scripts) works as follows:

- It wraps `requestAnimationFrame` to count callbacks and time them.
- It counts `clearRect` calls on `.trajectory-canvas`, one per `draw()`.
- It records long tasks, LoAF, Event Timing, LCP, paint and layout-shift entries, and a hydration marker (React props
  present on a client button).

CDP `Performance.getMetrics` deltas give main-thread, script, style and layout time per second. Chrome traces give the
per-frame breakdown.

### 3.1 Hero canvas: cost while animating

| | Desktop 1440×900, CPU 1× | Mobile 412×823 (DPR 1.75), CPU 4× |
|---|---|---|
| Canvas backing store | 950×974 | 562×917 (CSS 321×524) |
| Episodes per run, run length | 24, 3,859 ms (218 frames, 56.5 fps) | 14, 2,001–2,082 ms (61 fps) |
| Auto re-run gap | 7,014 ms after finish, so the canvas animates about 36% of the time | about 22% of the time |
| Draw JS per frame (`FireAnimationFrame`) | p50 0.42 / p95 0.65 / max 0.71 ms | p50 1.81 / p95 2.81 / max 4.59 ms |
| Main thread per frame (`BeginMainFrame`) | 1.66 ms (94.7 ms/s) | 5.95 ms (349.8 ms/s, 35% of one core) |
| Per-frame composition | anim JS 0.44, Layerize 0.41, Commit 0.27, style 0.24 (18 elements/frame), PrePaint 0.21, IntersectionObserver 0.11 | anim JS 1.86, Commit 1.23, style 0.92 (12 elements/frame), Layerize 0.92, PrePaint 0.77, IntersectionObserver 0.54 |
| GPU process main thread | 87.1 ms/s | 98.4 ms/s |
| Long tasks during animation | none; maximum rAF callback 2.0 ms | none from the canvas; maximum rAF callback 9.3 ms |

The style recalculation on every frame is not caused by the canvas. It comes from the always-running decorative CSS
loops (§3.3), which get restyled whenever a main frame happens anyway.

**What-if tests** (desktop 1×, CSS injected into the served HTML, `whatif.mjs gpu`):

| Variant | Main ms/s | Renderer compositor ms/s | GPU main ms/s | Viz ms/s |
|---|---|---|---|---|
| Baseline | 98.1 | 29.4 | 86.8 | 27.6 |
| `.trajectory-layer` mask removed | 100.4 | 29.0 | 85.8 | 25.5 |
| Hidden decorative loops paused | **64.2 (−35%)** | 29.8 | 90.3 | 28.5 |

The CSS `mask-image` has no measurable cost, so keep it. The header `backdrop-filter` also showed no measurable
difference during scrolling (GPU 103.5 ms/s with it, 105.8 ms/s without), so keep that too.

### 3.2 Does the canvas pause?

| Phase (desktop 1×) | Canvas draws/s | rAF callbacks/s | Main-thread ms/s |
|---|---|---|---|
| In view, idle between runs (3 s) | 0 | 0 | 6.0 |
| Hero scrolled off-screen (15 s, longer than the 7 s re-run timer) | **0** | **0** | 11.1 |
| Back in view | 84 draws within 1.5 s (pending re-run starts) | | |
| Spoofed `document.hidden = true` during a run (10 s; the browser still fires rAF) | **0** | **0** | 5.9 |
| Un-hidden | 84 draws within 1.5 s | | |
| Real background tab (another tab in front) | 0.5 | 0.4 | 3.0 |

On mobile 4× the results match: 0 draws off-screen and 0 when hidden, with 90–91 draws within 1.5 s of returning.

The real background tab result is inconclusive for the code path. Headless keeps `visibilityState` at `visible` and
only throttles rAF.

**Verdict.** The `IntersectionObserver` and `visibilitychange` handling in `TrajectoryField.tsx:350–361` works.

### 3.3 Idle work that never stops

With the hero off-screen and the canvas paused, the renderer compositor still issues 56.6 BeginFrames/s (10.5 ms/s) and
actually swaps only 0.9 times per second. `document.getAnimations()` lists what is still running, all infinite:

| Animation | Where it runs | Why that's wasted |
|---|---|---|
| 3 × `mini-travel` | `.mini-packet` inside the desktop `.preview-panel` | runs at `opacity: 0` while no row is hovered |
| 2 × `arch-travel-x`/`-y` | `.arch-packet` inside the collapsed, `inert` `.earlier-panel`s | runs while the accordion is closed |
| `exp-live-pulse` | `.exp-live::after` | runs while off-screen |
| scroll-timeline animations | `exp-rail-fill` ×2, `scroll-progress` | these are not infinite |

Pausing only the first two groups brought off-screen idle main-thread work from 7.3 to 2.0 ms/s and canvas-frame
main-thread work from 98.1 to 64.2 ms/s.

### 3.4 Memory (forced GC via `HeapProfiler.collectGarbage` before each read)

| Point | Desktop JS heap used | Nodes | JS listeners | Mobile 4× JS heap |
|---|---|---|---|---|
| After load and canvas start | 4.28 MB | 3,296 | 422 | 4.26 MB |
| After 60 s of idle animation in view | 4.50 MB | 3,312 | 422 | 4.50 MB |
| After 10 completed re-runs | 5.48 MB | 3,330 | 435 | 5.39 MB |
| After 204 pointer moves over the canvas (tooltips) | 5.60 MB | 3,335 | 435 | n/a |
| After 20 completed re-runs | 5.67 MB | 3,335 | 435 | 5.43 MB |

**No leak.** The second batch of 10 re-runs added only 0.07 MB on desktop and 0.04 MB on mobile, and the node and
listener counts stayed flat. The growth during the first batch is warm-up.

### 3.5 Input latency (INP proxy)

Script: `inp.mjs 1|4` (Event Timing with `durationThreshold: 16`, plus the precise probe described in §0).
Summary: `inp-post.mjs`. "ET" is the largest Event Timing duration among entries with an `interactionId`.

| Interaction | CPU 1×: ET max | 1×: handler avg / max | 1×: next paint avg / max | CPU 4×: ET max | 4×: handler avg / max | 4×: next paint avg / max |
|---|---|---|---|---|---|---|
| Skill matrix row click (desktop, ×6) | 48 | 2.2 / 2.9 | 28.7 / 35.7 | **5,384** | **207 / 974** | **1,906 / 5,381** |
| Skill matrix hover (60 cells, desktop) | n/a | (measured in §3.6) | | n/a | 0.3 / 3.4 per event | **778 / 2,194** |
| Accordion toggle (desktop, ×4) | 32 | 0.4 / 0.5 | 15.2 / 15.4 | 576¹ | 25 / 54 | 428 / 580¹ |
| Accordion toggle (mobile, ×4) | 48 | 0.6 / 0.7 | 32.3 / 32.6 | 72 | 4.9 / 7.6 | 75 / 156 |
| Mobile menu open and close (×3) | 48 | 6.5 / 12.3 | 32.4 / 33.1 | 120 | **37.6 / 82.4** | 79 / 162 |
| Contact textarea typing (desktop, 60 characters) | 32 | input 0.37 / 1.1 | 10.0 / 17.3 | 144 | input 3.1 / 15.1 | 28 / 64 (keydown max 129) |
| Contact textarea typing (mobile, 60 characters) | 48 | input 0.38 / 1.2 | 8.8 / 16.8 | 40 | input 1.8 / 4.5 | 10.7 / 18.3 |
| Re-run button click | 32 | 0.5 | 15.2 | 48 | 1.4 | 48 |
| `/work/proving-ground` architecture tabs (×6) | 32 | 0.8 / 1.7 | 15.2 / 15.9 | 48 | 4.4 / 9.9 | 25 / 33 |
| Baseline tap on plain text (mobile) | n/a | n/a | n/a | 40 | 0.07 | 32.8 / 41.8 |

¹ The desktop 4× accordion test ran right after the matrix tests. Transitions left over from the matrix were probably
still running, so these numbers are likely inflated. The mobile row is clean.

### 3.6 Skill matrix deep-dive (desktop 1440×900)

Script: `matrix.mjs <rate>`. Each run clicks one row, then hovers 20 cells, with a trace for each step.

| CPU | Row click: queueing / handlers / next paint | Hover over 20 cells: next paint p50 / p90 / max | Hover trace: main thread / style recalc (largest) / `transition*` events | Click trace: main thread / style / transition events |
|---|---|---|---|---|
| 1× | 24 / 4.1 / **52 ms** | 19 / 26 / 27 ms | 1,102 ms / 296 ms (11) / **8,100 events (105 ms)**, paint 114 ms | 224 / 69 / 903 |
| 2× | 68 / 11.4 / **129 ms** | 60 / **124 / 167** ms | 2,210 / 622 (52) / 8,100 (304 ms) | 508 / 160 / 903 |
| 4× | 811 / 112 / **1,828 ms** | n/a | 3,875 ms in 7.9 s / single recalc of **725 ms** over 254 elements / 4,299 events = **2,587 ms** (transitioncancel 919, transitionrun 775, transitionstart 743, transitionend 150) | single recalc of **471 ms** over 562 elements; 893 transition events |

The mechanism, all in `SkillMatrix.tsx` and `sections.css:396–415`:

1. Every `mouseenter` on a cell calls `setHover({row, col})`. That re-renders the whole SkillMatrix: 271 `<td>`s plus
   the hidden mobile list.
2. The re-render flips `data-row-hl` and `data-col-hl` on about 40–80 dots. Focusing a row on click calls
   `onFocus → setHover`, which flips `data-hovering` on the table and dims all 341 dots.
3. Every `.matrix-dot` transitions `opacity`, and its `transform` transition uses `var(--ease-spring)`, a `linear()`
   easing with 18 stops, plus a `calc()` delay computed for each element. So each change starts or cancels a transition
   per dot.
4. Each transition dispatches `transitionrun`, `transitionstart`, `transitionend` and `transitioncancel`. All of these
   bubble to React 19's root listener.

### 3.7 Other hot paths (traced)

| Path | Measured |
|---|---|
| Canvas hover tooltip (`canvashover.mjs`, 123 pointer moves) | Forced synchronous layout in 79 handlers (`replaceChildren`, then `offsetWidth` and `getBoundingClientRect`). Total 55 ms at 1× (0.7 ms each) and 225 ms at 4× (2.85 ms each). Handler p50 / p95 / max: 1.03 / 1.77 / 4.45 ms (1×), 4.42 / 6.90 / 19.45 ms (4×). |
| RevealObserver MutationObserver (`mo.mjs`) | 43 callbacks during 61 canvas-hover moves, because each tooltip rebuild is a mutation. Each callback runs `querySelectorAll` and re-observes 78 pending targets: 0.06 ms per callback at 1×, 0.34 ms at 4×. |
| Work-row hover: `font-stretch` 72%→108% over 700 ms, plus preview follow (`stretchhover.mjs`) | Over 1 s: Layout 27 × 1.44 ms (1×) and 25 × 5.08 ms (4×); main thread 141.5 ms (1×) and 577 ms (4×). What-if with `steps(7,end)`: Layout drops to 11 per second (14.6 ms at 1×, 41.6 ms at 4×), but total main-thread time stays about the same because of per-frame style and paint from the follow loop and the cursor ring. |
| Wheel scrolling the whole page (`scroll.mjs`, 120 × 60 px) | Main thread 243 ms/s (1×) and 683 ms/s (4×); 62–63 swaps/s. 193 Layouts in 6.3 s, caused by hover `font-stretch` transitions firing under a stationary cursor and by reveal transitions. |

---

## 4. CPU 4× + slow 4G (applied), cold cache, mobile 412×823

Scripts: `load.mjs <url> 3 throttled`, `animstart.mjs` (reads `Animation.startTime`, delay and duration of each h1
line), `fonttiming.mjs`, `heroload.mjs mobile 4`, `proving-grounddesk.mjs`.

### 4.1 Home: time to h1 visible, interactive, and LCP versus paint

| Metric | Run 1 | Run 2 | Run 3 | Median |
|---|---|---|---|---|
| TTFB | 565 | 564 | 564 | 564 ms |
| DOMContentLoaded | 2,446 | 1,499 | 1,502 | 1,502 ms |
| FCP = LCP (`load.mjs`) | 2,188 | 2,152 | 2,176 | **2,176 ms** |
| LCP entry size | 986 px² ("verified.") | 986 | 986 | n/a |
| h1 animation timeline start (`animstart.mjs`) | 2,120 | 2,291 | 2,164 | n/a |
| h1 fully readable (all three words at least 92% risen)² | 2,807 | 2,978 | 2,851 | **2,851 ms** (FCP + about 650 ms) |
| h1 settled ("verified." width fully open) | 4,460 | 4,631 | 4,504 | **4,504 ms** |
| Hydrated (React props on a client button; `animstart.mjs` runs) | 3,572 | 3,557 | 3,331 | **3,557 ms** |
| Hydrated (`load.mjs` runs) | 3,305 | 3,420 | 3,602 | 3,420 ms |
| Canvas first draw | 3,442 | 3,859 | 4,145 | 3,859 ms |
| Long tasks after FCP, each minus 50 ms (TBT-like) | 331 | 375 | 440 | **375 ms** |
| Long task before FCP | LoAF 1,478 ms | 579 ms @ 1,498 | 608 ms @ 1,501 | n/a |
| CLS | 0 | 0 | 0 | 0 |

² Computed from the measured `Animation.startTime + delay`, plus the time `cubic-bezier(0.16, 1, 0.3, 1)` takes to
reach 92% progress: 397 ms of the 1,100 ms rise, or 347 ms of the accent's 960 ms rise phase.

**Does the entrance animation delay LCP?** Not as a metric; LCP equals FCP in every run, in Lighthouse and in
Playwright. But that is only because LCP is recorded on the first sliver of "verified." that clears the
`overflow: clip` box. The clip box is enlarged by `padding-block: 0.1em 0.05em` and `overflow-clip-margin: 0.12em`
(`hero.css:61–65`, `globals.css:274–278`). The recorded size is 986 px², a small fraction of the word's final area.

The lead paragraph and CTAs fade in from `opacity: 0` and never become later LCP candidates. So Lighthouse (909 ms),
and any real-user LCP measured the same way, reports the hero as painted about 650 ms before the headline is readable,
and 2.3 s before it settles.

Separately, the TBT-like sum under applied throttling (375 ms) is well above Lighthouse's simulated TBT (103 ms), which
shows that Lantern under-models main-thread work on this page.

### 4.2 Why FCP is about 2.2 s: request contention, then CPU

From `fonttiming.mjs`, 3 runs:

- HTML `responseEnd` is at 734–742 ms. All subresources start between 605 and 647 ms.
- The render-blocking CSS (14,072 B) ends at 1,447–1,466 ms. Its theoretical solo time is about 640 ms after request
  start; the rest is bandwidth shared with 130 KB of preloaded fonts and 160 KB of async JS.
- Fonts end at 1,699–1,716 ms (mono) and 1,968–1,992 ms (Archivo).
- After the CSS arrives, a single 579–608 ms task (style and layout of the full DOM) runs before first paint, at
  2,056–2,312 ms.

Main-thread breakdown, from a trace with CPU 4× and network unthrottled (`heroload.mjs mobile 4`):

| Window | Breakdown |
|---|---|
| Navigation → FCP (1,044 ms) | Layout 676 ms (3 layouts), UpdateLayoutTree 190 ms, EvaluateScript 201 ms, ParseHTML 9 ms |
| Desktop 1×, for comparison | Layout 89 ms, style 39 ms before FCP at 248 ms |
| Accent `font-stretch` phase (1,031 ms) | 35 Layouts, p50 **6.53 ms** per frame and max 10.0 ms, each with 11 dirty objects; style 93 ms; paint 30 ms; main thread busy 738 ms of 1,031 (72%), overlapping canvas start and hydration |
| Same phase on desktop 1× | 37 Layouts, p50 2.10 ms per frame |

**What-if CSS injected into the served HTML** (`whatif.mjs load`). Mobile, CPU 4×, unthrottled network, cold cache,
median of 3 runs:

| Variant | FCP | Layout at load | Style at load | Main-thread tasks |
|---|---|---|---|---|
| Baseline | 572 ms | 383 ms | 130 ms | 1,097 ms |
| `main > section:not(#hero) { content-visibility: auto; contain-intrinsic-size: auto 1200px }` | **416 ms (−27%)** | **240 ms (−37%)** | **78 ms (−40%)** | **871 ms (−21%)** |
| `text-wrap: wrap` on h1–h4 and p (instead of balance or pretty) | 592 ms | 381 ms | 125 ms | 1,087 ms (no effect, so not the cause) |
| Both | 368 ms | 220 ms | 72 ms | 756 ms |

### 4.3 `/work/proving-ground`

| Profile | FCP (median) | LCP (median) | LCP element | Hydrated |
|---|---|---|---|---|
| Mobile, CPU 4× + slow 4G | 1,984 ms (1,908–2,072) | = FCP | `h1.case-title` | 3,444 ms |
| Desktop 1350×940, unthrottled | 140 ms (128–144) | **896 ms** (876–912) | `p.case-summary[data-reveal]` (71,706 px²) | 147–177 ms |
| Desktop 1350×940, CPU 4× + slow 4G | 1,840 ms (1,828–1,852) | **3,952 ms** (3,928–3,972) | `p.case-summary[data-reveal]` | 3,175–3,182 ms |

On desktop the largest element is the summary paragraph. It is `opacity: 0` (`html.js [data-reveal]`) until
RevealObserver runs after hydration and its 700 ms transition starts. As a result LCP lands 0.75 s after FCP
unthrottled and 2.1 s after FCP when throttled.

---

## 5. Caching, compression and images

Command: `curl -s -o /dev/null -D - -H 'Accept-Encoding: gzip, deflate, br, zstd' http://localhost:3100<path>`
(run with `MSYS_NO_PATHCONV=1` in Git Bash).

| Resource | Cache-Control | Encoding | Size |
|---|---|---|---|
| `/` (prerendered, `x-nextjs-cache: HIT`) | `s-maxage=86400, stale-while-revalidate=518400` and ETag | gzip | 206,268 raw → 29,451 gzip |
| `/work/proving-ground` | same | gzip | 60,302 → 12,682 |
| `/_next/static/chunks/*` (JS, CSS) | `public, max-age=31536000, immutable` | gzip | see §2.2 |
| `/_next/static/media/*.woff2` | `public, max-age=31536000, immutable` | none (woff2) | 40,480 / 90,096 |
| `/opengraph-image?b3caa213df0b6e3b` | `public, max-age=0, must-revalidate` (`x-nextjs-cache: HIT`) | none | 59,531 (PNG 1200×630) |
| `/apple-icon?c8725807827322d8` | `public, max-age=0, must-revalidate` | none | 5,317 (PNG) |
| `/icon.svg?icon.0pcgffccyqlaw.svg` | `public, max-age=0, must-revalidate` | gzip | 406 |
| `/manifest.webmanifest` | `public, max-age=0, must-revalidate` | gzip | 474 |
| `/Abhiraj_Govind_Resume.pdf` | `public, max-age=0` (ETag, Last-Modified) | none | 37,630 |

- **Compression.** `next start` applies gzip only. A request with `Accept-Encoding: br` alone comes back uncompressed.
  Brotli-11, measured locally:

  | Asset | gzip | brotli-11 | Saving |
  |---|---|---|---|
  | Home JS | 170.9 KB | 138.1 KB | −19% |
  | Home HTML | 29.5 KB | 19.9 KB | −33% |
  | CSS | 15.1 KB | 12.4 KB | |
  | Proving Ground HTML | 12.7 KB | 9.3 KB | |

  Production on Vercel or a CDN would normally apply brotli; check it after deploy.
- **HTML size.** The home HTML is 206 KB raw. 75.5 KB of it is the inline RSC payload, and 128 KB is markup. Of the
  markup, the Skills section is 67 KB: the desktop table is 45 KB and the hidden mobile list is 16.8 KB, and both are
  always rendered. The table includes 201 `<span class="sr-only">Not used</span>` and 270 inline `style="--r;--c"`
  attributes.
- **Images.** The pages have no raster images: 0 `<img>`, 0 `<picture>`, 0 inline `<svg>`, and the only `url()`
  references in CSS are fonts. The only rasters are the generated OG image and apple-icon PNGs, which the page never
  loads.

---

## 6. Code-level review

| File | Observations |
|---|---|
| `src/components/viz/TrajectoryField.tsx` | **Good:** canvas init deferred with `requestIdleCallback` (timeout 1500); DPR capped at 2; static lattice pre-rendered to an offscreen canvas, rebuilt only on resize; correct IO and `visibilitychange` pausing (`:350–361`); listeners passive and cleaned up. **Costs:** `ctx.font` set and `measureText("VERIFIER")` called every frame (`:198`, `:203`); `eps.some(...)` per frame (`:190`); finished episodes are re-stroked every frame. Tooltip: rebuilt with `replaceChildren` on every pointer move, then a layout read (`offsetWidth`, two `getBoundingClientRect`, `:300–305`), which forces layout (§3.7). Hit-testing scans all segments of all episodes on every uncoalesced `pointermove` (`:312–335`). The idle start (`:383–384`) lands inside the hero `font-stretch` phase on throttled loads. |
| `src/components/viz/trajectory/engine.ts` | Allocates only when a run is generated (`DIRS.map` per step, `pts.slice`, `log`), never per frame. Nothing to fix. |
| `src/components/viz/SkillMatrix.tsx` | Hover state lives in React (`:88`) and is set from every cell, column-head and row-head `mouseenter`, and from row `onFocus` (`:163`, `:199–201`, `:212`). Each change re-renders the 271-cell table and the hidden `< lg` list (`:268–292`). Combined with the per-dot transitions in `sections.css:405–415`, this produces the costs in §3.6. |
| `src/components/viz/ArchitectureFlow.tsx` | Cheap: tab click handler 0.8 ms (1×) / 4.4 ms (4×). `key={selected}` re-mounts two `<p>`s to replay the swap animation, which is fine. The decorative `arch-packet` loop (`work.css:433`) runs inside collapsed accordions as well. |
| `src/components/work/ProjectPreview.tsx` | `setActive` bails out when the value is unchanged, and the follow loop is rAF-based (good). But `clampTarget` reads `panel.offsetHeight` on every pointer move (`:44`) while the hovered title's `font-stretch` transition dirties layout each frame, so each move forces layout. All three MiniFlows stay mounted with infinite loops (`:133`, `work.css:252–259`). |
| `src/components/ui/Cursor.tsx` | rAF loop runs only until it converges (good). `pointerover` → `closest()` plus an unconditional `label.textContent` write. The ring `::before` transitions `background-color` and `border-color` (paint), which accounted for 19 repaints during a 1 s hover. Low cost. |
| `src/components/ui/Magnetic.tsx` | `getBoundingClientRect` on every pointer move (`:29`), and `el.style.transition` rewritten in every rAF (`:34`), which costs a style invalidation each time. `will-change-transform` is permanent (`:55`), but only on 1–2 elements. Low cost. |
| `src/components/ui/RevealObserver.tsx` | One IO for everything (good). The MutationObserver on `document.body` subtree (`:40–41`) rescans and re-observes every pending target on any mutation, including canvas-tooltip rebuilds (§3.7). It is never disconnected while targets remain. |
| `src/components/layout/SiteHeader.tsx` | Scroll handler is rAF-coalesced, and state setters bail out when unchanged (good). Imports `profile` from the `@/content` barrel (`:6`), which pulls the projects data into the client (P-06). `showModal()` with an `autoFocus` close button costs 6.5 / 12.3 ms of handler time at 1× and 37.6 / 82.4 ms at 4×. `backdrop-filter: blur(10px)` (`globals.css:361`) showed no measurable GPU cost. |
| CSS | Hero `font-stretch` keyframes (`hero.css:72–102`) are not composited and relayout every frame for about 1 s. Hover `font-stretch` transitions run 600–800 ms (`work.css:88–93, 172–178, 641, 1116`; `hero.css:337–342`; `contact.css:20–29`). The 341 matrix dots carry `transition: transform 520ms var(--ease-spring) calc(...)` plus opacity. `transition: height` on `.arch-progress` and `.matrix-skill::before`, and `grid-template-rows` on `.earlier-panel`, are layout transitions, but small. Masks: no measurable cost. `will-change`: only on Magnetic. No large blur except the header (measured, harmless). |

---

## 7. Findings

| ID | Severity | Metric | Location | Evidence | Recommended change and expected effect |
|---|---|---|---|---|---|
| P-01 | **High** | INP and main thread (desktop ≥ 1024 px) | `SkillMatrix.tsx:88, 130–131, 163, 199–201, 212`; `sections.css:396–415` | Row click next paint 52 ms (1×), 129 ms (2×), 1,828 ms (4×). Hover 20 cells: 1,102 ms main thread and 8,100 `transition*` events at 1×; hover p90 124 ms at 2×; at 4×, a single style recalc took 725 ms and transition events 2.6 s (§3.6). | (1) Remove `opacity` from the `.matrix-dot` transition and keep the entrance `transform` transition. If dimming should still fade, transition opacity on the row/column groups, not on 341 dots. This removes about 100 transitions and about 400 DOM events per move. (2) Move the crosshair out of React. Use one delegated `pointerover`/`pointerleave` listener on `<table>` that writes `data-hr` and `data-hc` on the table, put `data-r`/`data-c` on cells, and add about 39 CSS rules such as `.matrix[data-hc="3"] td[data-c="3"] .matrix-dot{opacity:1}`. Alternatively, memoise a `Row` component so a move re-renders at most 2 rows. (3) Don't `setHover` on `focus` caused by a click (`:199`). Expected: the transition-event share (105 ms at 1×, 304 ms at 2×) and React re-render cost go away, and click-to-paint at 2× should fall to roughly frame-bound, about 2 frames. Not measured. |
| P-02 | **High** | FCP, TBT and style/layout at load (mobile) | home sections (`page.tsx`), `globals.css` (no containment) | Lighthouse: style+layout is the largest main-thread bucket (679–708 ms simulated). Trace at 4×: 676 ms of layout before FCP. Slow 4G: a 579–608 ms style/layout task runs after CSS arrival, before FCP at 2.2 s. What-if: FCP −156 ms (−27%), layout −37%, style −40%, tasks −21% (§4.2). | Add `content-visibility: auto; contain-intrinsic-size: auto 1200px` (tune per section) to the below-the-fold sections: About, Experience, Skills, Recognition, Contact. **Do not** apply it to `#work` unless PreviewHost's `position: fixed` panel is portaled to `<body>`: paint containment would make the section its containing block. Expected: about −150 ms FCP at 4× (measured with injected CSS), lower TBT, and cheaper first layout. The IO reveals and `view()` timelines keep working. |
| P-03 | **Medium** | LCP (desktop case studies) | `src/app/work/[slug]/page.tsx:124` (`data-reveal` on `p.case-summary`) | LCP is `p.case-summary` at 876–912 ms unthrottled versus FCP 128–144 ms, and 3.93–3.97 s throttled versus FCP 1.84 s. Lighthouse desktop LCP is 646 ms with an 879 ms observed render delay (§4.3). | Don't gate above-the-fold content on JS. Replace `data-reveal` on the case hero summary (and any other first-viewport elements) with the CSS-only `enter-fade` used on the home hero. Expected: LCP ≈ FCP, which saves about 0.75 s unthrottled and about 2.1 s throttled on desktop, and about 0.4 s in Lighthouse desktop. |
| P-04 | **Medium** | Perceived LCP (home); metric validity | `hero.css:61–102`, `globals.css:274–278, 314–316` | LCP is a 986 px² sliver at FCP (2,176 ms). The h1 is readable at 2,851 ms (+650 ms) and settles at 4,504 ms (§4.1). | Keep the masked rise and the width-opening, but tighten the timeline. Start all three lines within about 60 ms (now 120 + i·110 ms), shorten the rise from 1,100 ms to about 600 ms, and begin the `font-stretch` opening right after the rise (now held until 48% of 2 s). Expected: headline readable within about 300–400 ms of first paint instead of about 650 ms (computed from the easing). Reported LCP is unchanged, so the reported LCP and what users actually see would line up. |
| P-05 | **Medium** | Bytes on the critical path; FCP under contention | `src/app/layout.tsx:13–24` (next/font Google) | Fonts are 130.6 KB, 38% of page weight, both preloaded at High priority. `wdth` adds 55,176 B. Under slow 4G the 14 KB CSS finishes at 1.45 s because it shares bandwidth with the preloads (§2.4, §4.2). | Self-host via `next/font/local`, keeping `wdth` 62–125 for the identity. Instance Archivo `wght` to 400–800 and JetBrains Mono to 400–500, and subset to Basic Latin + Latin-1 + used punctuation. Measured: 101.7 KB total (−28.9 KB). A tight subset of the site's 99 characters gives 68.6 KB (−62.0 KB, −47%), but needs regeneration when copy changes. Expected: CSS and HTML finish earlier on slow links, by roughly the transfer time of the saved bytes (about 0.16–0.34 s at 1.47 Mbps). Not measured end-to-end. |
| P-06 | **Medium** | JS bytes and parse time on every route | `SiteHeader.tsx:6` (`import { profile } from "@/content"`) | The root-layout chunk carries 17,385 B raw (6,513 B gzip, 5,345 B br) of dead `projects`/`roles` data (§2.2). | Use `import { profile } from "@/content/profile"` in client components, or pass `name`, `initials`, `resume` and `email` as props from the server layout. Optionally make `featuredProjects`/`earlierProjects` functions so the bundler can drop them. Expected: −6.5 KB gzip JS on every page. |
| P-07 | **Medium** | FCP (render-blocking CSS) | `globals.css:1–5` (one bundle for all routes); `next.config.ts` | One 66.7 KB raw / 15.1 KB transfer CSS file, 30–53% unused per route. Lighthouse estimates 120 ms (home mobile), 210 ms (proving-ground mobile) and 60 ms (proving-ground desktop) of render-blocking savings. | Try `experimental: { inlineCss: true }` (documented in `node_modules/next/dist/docs/.../inlineCss.md`; trade-off: duplicated in the RSC payload, no separate caching) and re-measure. Or move case-study-only rules (`work.css` case sections) into a stylesheet imported by `work/[slug]`. Expected: one fewer request RTT before first paint; Lighthouse estimates 60–210 ms. |
| P-08 | **Medium** | Main thread per frame, idle CPU and battery | `work.css:252–259` (`.mini-packet`), `work.css:433` (`.arch-packet`), `sections.css:96–102` (`.exp-live::after`) | Infinite loops keep running while invisible. The compositor runs 56 BeginFrames/s forever, about 10 ms/s. What-if pausing the hidden ones: main thread during canvas frames 98.1 → 64.2 ms/s (−35%); off-screen idle 7.3 → 2.0 ms/s (§3.3). | `.preview-panel:not([data-active=true]) .mini-packet, .earlier-item:not([data-open=true]) .arch-packet { animation-play-state: paused }`. Pause `.exp-live::after` when off-screen (RevealObserver can toggle a class) or limit it to a few iterations. Expected: −35% canvas-frame main-thread time (measured), and the compositor can idle. |
| P-09 | **Medium** | Smoothness during load (hero width animation) | `hero.css:72–102`; `TrajectoryField.tsx:383–384` | The `font-stretch` phase relayouts every frame: p50 6.5 ms at 4×, 35 layouts. Lighthouse flags it as non-composited. The canvas first draw (3.44–4.15 s) overlaps that phase (3.43–4.47 s), and so does hydration; the main thread is 72% busy (§4.2). | Keep the effect but make it cheaper. (1) Start TrajectoryField after the accent's `animationend`, or after `max(idle, 2.4 s)`, so the two never overlap. (2) Optionally quantise the opening with `steps(8–10)`: on the hover titles, `steps(7)` cut layouts per second from 27 to 11 and layout time by 62–67%. (3) Optionally add `contain: layout paint` on `.hero-title .line` (not measured). |
| P-10 | Low | Hover jank (`font-stretch` transitions) | `work.css:88–93, 172–178, 641, 1116`; `hero.css:337–342`; `contact.css:20–29`; `ProjectPreview.tsx:44` | Work-row hover: Layout 1.44 ms per frame (1×) and 5.08 ms (4×); main thread 141 ms per hover-second (1×) and 577 ms (4×). The `offsetHeight` read on every move forces layout during the transition (§3.7). | Use `steps(6–8)` or about 350 ms on the `font-stretch` transitions (layout −62% measured). Cache the panel height once per `active` change instead of reading `offsetHeight` on every move. |
| P-11 | Low | INP (canvas tooltip) | `TrajectoryField.tsx:284–310, 312–335` | Forced layout on 79 of 123 moves; handler p95 6.9 ms, max 19.5 ms at 4×. Each rebuild also triggers the RevealObserver MutationObserver. | Coalesce `pointermove` to one per rAF. Rebuild the tip only when `(hover, shown)` changes. Read `getBoundingClientRect` before writing DOM. Cache the tip size per content. Expected: forced layouts go from about 64% of moves to about 0. |
| P-12 | Low | Main thread on DOM mutation | `RevealObserver.tsx:37–41` | 43 callbacks per 61 hover moves; 0.06 ms per callback (1×), 0.34 ms (4×). | Only rescan when `addedNodes` contain `[data-reveal]`. Observe `main` instead of `body`. Disconnect when nothing is pending. |
| P-13 | Low | Canvas per-frame micro-costs | `TrajectoryField.tsx:172–176, 190, 198, 203` | Draw JS p50 0.42 ms (1×), 1.81 ms (4×). | Cache the label width and the font string. Track `reached` as a boolean. When an episode finishes, bake it into the offscreen lattice layer so each frame strokes only running episodes. Expected: lower draw JS late in each run. Not measured. |
| P-14 | Low | HTML weight and DOM size | `SkillMatrix.tsx:206–223, 268–292` | Home HTML is 206 KB raw (29.5 KB gzip), with 75.5 KB of RSC payload. Skills is 67 KB of the 128 KB markup; the DOM has 2,150 elements (§5). | Trim per-cell markup: derive the stagger from `--r` on `<tr>` plus `:nth-child` instead of 270 inline styles, and agree with the accessibility audit on a lighter "not used" encoding. Expected: smaller HTML and RSC payload, and cheaper first layout. |
| P-15 | Low | Repeat-visit caching | `public/Abhiraj_Govind_Resume.pdf`; `next.config.ts` `headers()` | PDF served with `max-age=0`; OG image and icons with `max-age=0, must-revalidate`. | Add a `headers()` rule for the PDF, for example `public, max-age=86400, stale-while-revalidate=604800`, or version the filename and mark it `immutable`. Metadata images are already URL-hashed, so a CDN can cache them. |
| P-16 | Low (environment) | Transfer size | `next start` | gzip only. Brotli-11 would cut home JS from 170.9 to 138.1 KB, HTML from 29.5 to 19.9 KB, and CSS from 15.1 to 12.4 KB. | Make sure the host or CDN serves brotli (Vercel does). Verify with `curl -H 'Accept-Encoding: br'` after deploy. |
| P-17 | Info | Framework JS | `01t2i9pe5vz2-.js` | 27–29 KiB unused (38%) and 14 KiB of legacy polyfills (Next `polyfill-module`). Framework is 83.5% of JS. No duplicates. | No app-side action. `browserslist` does not remove `polyfill-module`. |
| P-18 | Info | Cross-route prefetch | `/` links on case pages | `/work/proving-ground` prefetches the home RSC (12.4 KB) and home chunks (14.8 KB) after load. | This is intended (instant back navigation). Optionally set `prefetch={false}` on the logo link to save about 27 KB on metered connections. |
| P-19 | Pass | Canvas lifecycle, memory, CLS | `TrajectoryField.tsx:350–361` | Zero draws off-screen and when hidden; resumes within 1.5 s; heap flat after warm-up; CLS 0; CSS mask and header blur have no measurable GPU cost. | Keep as is. |

## 8. Top recommendations (in order)

1. **P-01:** take the skill-matrix crosshair out of React state and drop the per-dot opacity transitions.
2. **P-02:** add `content-visibility: auto` to the below-the-fold home sections, except `#work` unless its preview panel
   is portaled.
3. **P-03 and P-04:** stop gating the case-study summary on JS reveal, and tighten the home h1 entrance so the headline
   is readable within about 350 ms of first paint.
4. **P-05 and P-06:** self-host instanced and subset fonts with `wdth` kept (−29 to −62 KB), and stop importing the
   `@/content` barrel into client components (−6.5 KB gzip on every route).
5. **P-08 and P-09:** pause invisible infinite loops (−35% canvas-frame main-thread time), and start the canvas after
   the hero width animation finishes.

## Appendix: reproduce

All scripts are in `.lighthouse/runtime/scripts/`; raw outputs are in `.lighthouse/runtime/results/` and
`.lighthouse/*.json`. The server must be running on :3100.

```bash
node .lighthouse/runtime/scripts/canvas.mjs desktop        # canvas cost, pausing, memory (≈4 min)
node .lighthouse/runtime/scripts/canvas.mjs mobile4x
node .lighthouse/runtime/scripts/trace-sum.mjs <trace.json>  # per-thread breakdown of a saved trace
node .lighthouse/runtime/scripts/inp.mjs 1 && node .lighthouse/runtime/scripts/inp.mjs 4
node .lighthouse/runtime/scripts/inp-post.mjs inp-4x.json
node .lighthouse/runtime/scripts/matrix.mjs 1|2|4
node .lighthouse/runtime/scripts/load.mjs http://localhost:3100/ 3 throttled
node .lighthouse/runtime/scripts/load.mjs http://localhost:3100/work/proving-ground 3 throttled
node .lighthouse/runtime/scripts/animstart.mjs
node .lighthouse/runtime/scripts/fonttiming.mjs
node .lighthouse/runtime/scripts/heroload.mjs mobile 4 ; node .lighthouse/runtime/scripts/heroload.mjs desktop 1
node .lighthouse/runtime/scripts/proving-grounddesk.mjs
node .lighthouse/runtime/scripts/whatif.mjs load ; node .lighthouse/runtime/scripts/whatif.mjs gpu
node .lighthouse/runtime/scripts/canvashover.mjs 1|4 ; node .lighthouse/runtime/scripts/mo.mjs
node .lighthouse/runtime/scripts/stretchhover.mjs ; node .lighthouse/runtime/scripts/stretchhover2.mjs ".work-row-title{transition:font-stretch 700ms steps(7,end),color var(--dur-2) var(--ease-out)!important}"
node .lighthouse/runtime/scripts/scroll.mjs
node .lighthouse/runtime/scripts/coverage.mjs
node .lighthouse/runtime/scripts/sizes.mjs .next/static/chunks
# Fonts (fontTools 4.59.2; -P keeps the script/cwd off sys.path):
PYTHONIOENCODING=utf-8 python -P .lighthouse/runtime/scripts/fontinfo.py <dir with allpages.html + woff2 copies>
PYTHONIOENCODING=utf-8 python -P .lighthouse/runtime/scripts/fontexp.py <dir> ; python -P .lighthouse/runtime/scripts/fontexp2.py <dir>
```

The scripts write traces and JSON to the session scratch directory hard-coded in `S` at the top of each file. Change it
before re-running.

---

## Regression round (e00376c)

Re-measured against a new production build of commit `e00376c` on :3100 (`.next/BUILD_ID` written 20:23:47). HEAD is
now `b9c7a4b`, which only removes generated a11y scan files, so the source is unchanged. As before, nothing was rebuilt
or edited.

New raw data:

- Lighthouse: `.lighthouse/r2/` (default settings), `.lighthouse/r2-cal/` (CPU-calibrated)
- Playwright results: `.lighthouse/runtime/results-r2/`
- Scripts: `.lighthouse/runtime/scripts/`, all files with a `2` suffix, plus `anchor*.mjs`, `matrixab.mjs`,
  `transwho.mjs`, `anims.mjs`, `run-lh2*.sh` and `lh-summary2.mjs`

`instrument.js` now also probes `pointerover`. The matrix crosshair moved to a `pointerover` listener, so the old probe
would have missed it.

### R.0 These numbers are not directly comparable with round 1

Two things changed on the host between rounds:

1. **The laptop was on battery** (`Win32_Battery.BatteryStatus = 1` for most of the round, AC only at the very end),
   with the CPU at about 2.3 GHz and about 83% "processor performance". Lighthouse's `benchmarkIndex` fell from a median
   of **3,417** in round 1 to **1,751–2,180** in round 2.
2. **Other test suites ran against the same server at the same time.** They included a Playwright e2e suite with 8
   workers, `tests/a11y/*.mjs`, eslint, unit tests and another `npx lighthouse`. System CPU sat at 85–100% for the whole
   Playwright part of this round. Three of the nine calibrated Lighthouse runs failed with `NO_NAVSTART` at
   benchmarkIndex 903–1,229.

To keep the conclusions honest despite this:

- **Same-session A/B tests.** For the fixes that can be toggled, I injected CSS into the served HTML and ran the
  variants interleaved (round-robin), so background load hits all variants equally.
- **CPU-independent counts.** Transitions started, DOM events dispatched, draws, runs, bytes and LCP elements don't
  depend on CPU speed.
- **A calibrated Lighthouse set.** `--throttling.cpuSlowdownMultiplier=2.3`, which is 4 × about 1,950/3,417.
- **Timing comparisons treated as conservative.** When a round-2 timing is equal to or better than round 1 on this
  slower, loaded host, it counts as an improvement. A worse round-2 timing is **not** treated as a regression unless an
  A/B test or a count confirms it.

### R.1 Lighthouse (3 runs each, default settings, median and range)

| Route / preset | Perf | A11y | BP | SEO | FCP ms | LCP ms | TBT ms | CLS | SI ms | Observed LCP | benchmarkIndex |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` mobile | **95** (86–97) | 100 | 100 | 100 | 1,004 (928–1,078) | 1,004 (928–1,078) | 271 (186–545) | 0 | 1,380 (1,265–1,933) | 304 | 1,796 (1,663–1,891) |
| `/` desktop | **100** | 100 | 100 | 100 | 297 (290–297) | 297 (290–297) | 5 (4–11) | 0 | 501 (494–528) | 361 | 1,751 |
| `/work/proving-ground` mobile | **98** (96–98) | 100 | 100 | 100 | 932 (912–982) | 932 (912–982) | 166 (153–231) | 0 | 982 (938–988) | 221 | 2,124 |
| `/work/proving-ground` desktop | **100** | 100 | 100 | 100 | 258 (256–262) | **258** (256–262) | 15 (5–16) | 0 | 380 (377–390) | 268 | 1,998 |
| `/work/task-triad` mobile | **100** (99–100) | 100 | 100 | 100 | 911 (910–912) | 911 (910–912) | 65 (61–93) | 0 | 911 (910–931) | 204 | 2,180 |
| `/work/task-triad` desktop | **100** | 100 | 100 | 100 | 252 (252–255) | 252 (252–255) | 1 (0–5) | 0 | 332 (326–344) | 234 | 2,090 |

**Calibrated mobile runs** (`cpuSlowdownMultiplier 2.3`, emulating round 1's effective device; failed runs excluded):

| Route | Valid runs | Perf | LCP | TBT | Main-thread style+layout |
|---|---|---|---|---|---|
| `/` | 1 of 3 | 100 | 911 ms | 33 ms | 627 ms (round 1: 679–708) |
| `/work/proving-ground` | 3 | 100 | 911 ms | 68 ms (30–81) | n/a |
| `/work/task-triad` | 2 | 100 | 911 ms | 64 ms (31–64) | n/a |

**LCP elements**

| Page | LCP element |
|---|---|
| Home | still `h1 … span` "verified." |
| Case studies, mobile and desktop | `h1.case-title`. On proving-ground desktop the summary paragraph is no longer the LCP element, and LCP fell from 646 ms to 258 ms (= FCP). |

**Transfer per route**

| Route | Total transfer, round 2 | Round 1 | JS | Notes |
|---|---|---|---|---|
| Home | 348,995 B | 353,628 B (−4.6 KB) | 165,065 B (was 170,900) | HTML 31,823 (+0.9 KB), CSS 15,778 (+0.6 KB), fonts unchanged at 132,425 |
| Proving Ground | 346,778 B | n/a | 151,673 B critical (was 158,147) | still prefetches home: RSC 12,107 + chunks 15,566 |
| Task Triad | 345,620 B | n/a | n/a | |

**Still flagged by Lighthouse**

- Render-blocking CSS: task-triad mobile est. 140 ms, task-triad desktop 40 ms.
- Unused JS: 26–29 KiB (React DOM chunk).
- Legacy JS: 14 KiB.
- `hero-rise-open` is still non-composited (`font-stretch`).
- New: `forced-reflow-insight` fails on home and proving-ground mobile (R-02).

### R.2 Status of round-1 findings

| ID | Status | Evidence (round 2) |
|---|---|---|
| P-01 skill-matrix hover and click | **Mostly fixed; one cost remains (R-03)** | See below. |
| P-02 load-time style and layout | **Partly fixed, and caused a High regression (R-01)** | See below. |
| P-03 case-study LCP gated on JS | **Fixed** | See below. |
| P-04 hero headline readable late | **Partly fixed** | See below. |
| P-05 fonts | Not changed | Same two woff2 files (90,096 + 40,480 B), still preloaded. |
| P-06 content barrel in the client bundle | **Fixed** | Root-layout chunk `0x_1j96p7a_hy.js` is 16,200 B raw / 6,228 B gzip, down from 32,322 / 12,320 (−6.1 KB gzip). It contains no `projects` or `roles` data; the page chunk doesn't either. |
| P-07 render-blocking CSS | Not changed | One stylesheet, `04ipqqflv9681.css`, 70,384 B raw (was 66,692; cascade layers and new rules) / 15,778 B transfer. No `inlineCss`. |
| P-08 invisible infinite loops | **Fixed** | See below. |
| P-09 canvas start overlapping the hero animation | **Fixed** | See below. |
| P-10 hover `font-stretch` jank | Partly fixed | `ProjectPreview` now reads `offsetHeight` once per show. The 600–800 ms `font-stretch` hover transitions are unchanged. Not re-measured. |
| P-11 canvas tooltip | Partly fixed | The tip is rebuilt only when `(episode, shown)` changes. `getBoundingClientRect` ×3 and `offsetWidth` are still read on every move (`TrajectoryField.tsx:340–352`). Not re-measured. |
| P-12 RevealObserver MutationObserver | **Fixed** | It now observes only added subtrees (`RevealObserver.tsx`). |
| P-13 canvas per-frame micro-costs | Not changed | `ctx.font`, `measureText` and `eps.some` still run every frame (`TrajectoryField.tsx:215, 223, 228`). Draw JS is 0.59 ms per frame on this slower host. |
| P-14 HTML and DOM weight | Got slightly worse | Home HTML is 219,883 B raw (+6.6%) / 30,440 gzip; RSC payload 80.5 KB (was 75.5); 2,217 elements (was 2,150). The no-JS `arch-static` lists and copy changes account for this. |
| P-15 PDF caching | Not changed | `/Abhiraj_Govind_Resume.pdf` is still `Cache-Control: public, max-age=0`. |
| P-16 to P-18 | Unchanged | Environment and framework findings; prefetch behaviour on case pages is the same. |
| P-19 canvas lifecycle | Still passes | See below. |

**P-01 detail.** Measured with `matrix2.mjs`, `matrixab.mjs` and `transwho.mjs`:

- The React re-render is gone (memoised rows plus delegated `pointerover`). The delegated handler takes at most
  1.4 ms (1×) and 3.2 ms (2×).
- Per-dot opacity transitions are gone.
- A row click now starts 40 transitions and 120 `transition*` events, down from 301 and 903.
- Hovering 20 cells still starts **1,317 background-color transitions on `td`** (about 66 per move) and 29 on `th`,
  which is 4,071 `transition*` events. Round 1 had 8,100.
- Latency on the slower, loaded host:

  | CPU | Interaction | Round 1 | Round 2 |
  |---|---|---|---|
  | 1× | Click next paint | 52 ms | **36 ms** |
  | 1× | Hover p50 / p90 / max | 19 / 26 / 27 ms | 26 / 36 / 39 ms |
  | 2× | Click next paint | 129 ms | **98 ms** |
  | 2× | Hover p50 / p90 / max | 60 / 124 / 167 ms | **58 / 64 / 92 ms** |

**P-02 detail.** `.defer-render` is on Experience, Skills, Recognition and Contact. An interleaved A/B (5 rounds, mobile,
CPU 4×) compared the shipped page with the same page with `.defer-render` switched off. FCP was too noisy under the
background load to call (644–1,824 ms).

| Variant | Layout at load | Style at load | Main-thread tasks |
|---|---|---|---|
| `.defer-render` switched off | 2,207 ms | 987 ms | 6,132 ms |
| Shipped | 1,858 ms (**−16%**) | 806 ms (**−18%**) | 5,129 ms (**−16%**) |
| Shipped, plus About and Work deferred | 1,412 ms (**−36%**) | 567 ms (**−43%**) | 4,405 ms (**−28%**) |

**P-03 detail.**

- Lighthouse desktop proving-ground LCP: 258 ms (= FCP), down from 646 ms.
- Playwright desktop proving-ground: LCP is `h1.case-title` at FCP in all 3 unthrottled runs.
- Under CPU 4× + slow 4G, when the summary does become LCP (1 of 3 runs, at FCP + 0.9 s via the CSS `enter-fade`),
  it lands **before** hydration (4,676 ms versus hydration at 5,021 ms).

**P-04 detail** (`animstart2.mjs`, 3 throttled runs):

- Rise is now 900 ms; the accent runs 1,300 ms, reaching its rise end at 42% (546 ms).
- The headline is readable (all three words at least 92% risen) at FCP + **~500 ms** (median 2,843 versus FCP 2,340),
  down from FCP + 650 ms.
- It settles at FCP + **1.6 s**, down from 2.3 s.
- The 120 ms + i·110 ms stagger is unchanged.
- LCP is still the 986 px² sliver.

**P-08 detail.**

- `document.getAnimations()` after a full scroll plus 15 s shows only scroll-timeline animations (`progress-grow`,
  `exp-rail-fill`). None are infinite.
- After the canvas stops: **0.0 compositor BeginFrames/s, 0.1 ms/s main thread, 0 swaps**. Round 1 had 56
  BeginFrames/s and 7–11 ms/s forever.

**P-09 detail.**

- The canvas starts 1.4 s plus idle after hydration; first draw at 1,934 ms at desktop 1×.
- It runs exactly **3 auto runs** (3,849 / 3,514 / 3,457 ms at about 60 fps, about 7 s apart) and then stops: 0 draws
  and 0.3 ms/s main thread.
- The accent animation ends about 1.64 s after the CSS timeline starts, so it no longer overlaps the canvas start.

**P-19 detail.**

| Check | Result |
|---|---|
| Off-screen mid-run | 0.3 draws/s, resumes with 54 draws within 1 s |
| Spoofed hidden mid-run | 0.5 draws/s, resumes with 63 draws within 1 s |
| New Pause toggle | stops drawing within about 0.4 s of the click; resumes with 66 draws within 1 s |

| Memory point | JS heap | Nodes | Listeners |
|---|---|---|---|
| After load | 4.34 MB | 3,383 | 443 |
| After 60 s | 4.50 MB | n/a | n/a |
| After 10 re-runs | 5.47 MB | n/a | n/a |
| After 20 re-runs | 5.69 MB | 3,422 | 456 |

The second batch of 10 re-runs added +0.08 MB, and node and listener counts stayed flat: **no leak**.

### R.3 New findings and regressions

| ID | Severity | Metric | Location | Evidence | Recommended change |
|---|---|---|---|---|---|
| R-01 | **High** | In-page navigation lands on the wrong section; CLS does **not** catch it | `sections.css:507–510` (`.defer-render { content-visibility: auto; contain-intrinsic-size: auto 1400px }`) on Experience, Skills, Recognition and Contact | Measured with `anchor.mjs` (offsets in the table below). CLS was 0 in every case, and the error persists 1.5 s later. Focus still moves to the heading, which sits at the bottom edge on desktop (top 895 px of 900) and is off-screen on mobile. Round 1's P-02 recommendation didn't test anchor navigation; this regression follows from it. **Confirmed causal:** with `.defer-render { content-visibility: visible }` injected, every case lands at 0 px. The mobile page also grows from 13,104 to 17,273 px as the sections render (scrollbar jump). | Keep the deferral but make anchor scrolling see real sizes. **Prototype measured:** a capture `click` listener on same-page `#` links adds `html.cv-off` (`.cv-off .defer-render { content-visibility: visible }`) and removes it on `scrollend`. In-page nav then lands at **0 px** on desktop and mobile (CLS 0.005–0.006 on mobile), and the remembered sizes (`auto`) keep later navigations accurate. **Deep links need the same treatment on load:** keep `cv-off` until the first `scrollend` after hydration, then call `scrollIntoView()` on the target again. My injected prototype did not fix deep links (still +666 / +607 px). Alternatives: per-breakpoint `contain-intrinsic-size` near the real heights (desktop 2,355 / 2,323 / 996 / 1,246; mobile 3,219 / 4,341 / 1,206 / 1,647; fragile), or keep `.defer-render` only on `#contact`, the last target (small gain). |
| R-02 | Low | `forced-reflow-insight` now fails on home and proving-ground mobile | `SiteHeader.tsx` scroll effect (`let anchor = window.scrollY` on mount; chunk `0x_1j96p7a_hy.js` col ~8,307–8,376) | 0.5–0.95 ms attributed, plus 29–35 ms unattributed. The same read existed in round 1; it now shows up on the slower host. | Initialise `anchor` inside the first rAF, and read `scrollY` only in the rAF callback. |
| R-03 | Low | Main thread and paint during matrix hover (desktop) | `sections.css:267–270` (`.matrix th, .matrix td { transition: background-color var(--dur-2) … }`) | About 66 `td` background transitions per move (1,317 per 20 moves; 4,071 `transition*` events). A/B with `transition: none`: hover main thread 912→709 ms at 1× (**−22%**) and 1,875→1,198 ms at 2× (**−36%**); hover p50 next paint at 2× 58→36 ms; transitions 1,347→1. | Switch the crosshair background instantly (drop the transition on `td`/`th`), or animate one absolutely positioned row bar and one column bar with `transform` (compositor-only). |
| R-04 | Info | TTFB (proxy on `/work/:slug`) | `src/proxy.ts` | Local TTFB median over 25 requests: proving-ground 6.2 ms, task-triad 6.2 ms, home (no proxy, larger document) 11.5 ms. An unknown slug returns a real 404 in 4.8 ms. The matcher doesn't cover `/work/:slug/opengraph-image` (correct). | No local cost is measurable. On Vercel this is a middleware invocation per case-study request, including RSC prefetches; verify after deploy. `dynamicParams = false` is not available with Cache Components (`node_modules/next/dist/docs/…/dynamicParams.md`), so the proxy is a reasonable choice. |
| R-05 | Info | Reveal choreography on slow devices | `layout.tsx` inline `jsFlag` (3.5 s fail-safe) | Hydration under CPU 4× + slow 4G was 3.42–3.56 s in round 1; the fail-safe fires at about 4.1 s after navigation. That is safe on round 1's device profile, but the margin is about 0.5 s, and on slower devices the reveals switch off silently (measured CLS still 0). | Fine as a fail-safe. Consider a later deadline, or starting the timer at `DOMContentLoaded`. |

R-01 offsets (`anchor.mjs`). The section should land at `scroll-padding-top` (84 px); the value is how far past that it
landed. `about`, `work` and `experience` landed at 0 px on both viewports.

| Navigation | Desktop 1440×900 | Mobile 412×823 |
|---|---|---|
| Header link to **Skills** | **+666 px** (lands in Experience) | **+1,658 px** |
| Header link to **Contact** | **+607 px** | **+4,439 px** |
| Deep link `/#skills` | +666 px | n/a |
| Deep link `/#contact` | +607 px | n/a |

### R.4 CPU 4× + slow 4G (applied) on a starved host, for the record only

These runs happened with system CPU at 100% from other agents' test suites. They are **not valid for comparison** with
round 1 (home FCP 2,176 ms, hydrated 3,420 ms):

| Route (3 runs, median) | FCP | Final LCP | Hydrated | TBT-like (after FCP) | CLS |
|---|---|---|---|---|---|
| `/` | 2,452 ms (1,848–4,496) | 3,896 ms ("verified.") | 8,118 ms | 2,581 ms | 0 |
| `/work/proving-ground` | 3,224 ms (2,044–3,556) | 3,224 ms (h1) | 5,636 ms | 1,559 ms | 0 |
| `/work/task-triad` | 2,188 ms (2,052–2,196) | 2,196 ms (h1) | 3,925 ms | 1,190 ms | 0 |

The hero timings in R.2 are robust to this because they are offsets on the CSS animation timeline. To get valid
round-to-round numbers for this table, re-run `load2.mjs` and `run-lh2.sh` on AC power with no other test suites
running.

### R.5 Remaining issues, by priority

1. **R-01:** fix anchor scrolling with `content-visibility` for in-page nav (prototype measured) and for deep links.
2. **R-03:** drop the `td`/`th` background transition in the matrix (−22 to −36% hover main-thread time).
3. **P-05:** fonts, 130.6 KB preloaded, unchanged; instancing or subsetting saves 29–62 KB.
4. **P-07:** CSS is still render-blocking, 15.8 KB transfer, an estimated 40–140 ms.
5. Extend deferral to About and Work (measured: layout −36% versus −16% shipped) once R-01 is solved. Work needs the
   preview panel portaled first.
6. **P-13, P-11 and P-10** remain at Low severity.
