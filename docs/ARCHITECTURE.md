# Architecture

Owner: Chief Architect. This file is the source of truth for technical decisions. Changes to stack, structure or conventions are recorded here first.

## Concept

**Measured, never claimed.** Abhiraj's work is about verification: environments where AI agents are tested, records of what they did, and checks that decide whether they succeeded. The site applies the same rule to itself. Every claim on it maps to a source (résumé, repository, or project documentation), recorded in [`CONTENT_SOURCES.md`](CONTENT_SOURCES.md). No skill bars, no invented metrics.

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16.4 (App Router, Turbopack, Cache Components) | Static prerender of every page, file-based metadata (OG, sitemap, robots), Route Handlers for the one server endpoint. |
| UI | React 19.3 | Native `<ViewTransition>` gives shared-element page transitions without an animation library. |
| Language | TypeScript, `strict` | Typed content database catches broken references at build time. |
| Styling | Tailwind CSS 4 with CSS-first `@theme` tokens | Tokens live in one file (`src/app/globals.css`). |
| Fonts | `next/font/google`: Archivo (variable `wdth` 62–125, `wght`), JetBrains Mono | Self-hosted, no layout shift, no third-party request at runtime. |
| Motion | Hand-written primitives (IntersectionObserver, rAF, CSS `linear()` springs, View Transitions) | Every effect needed is small. A motion library would add ~30–40 KB gzip for no capability we use. |
| Email | Resend REST API called with `fetch` | No SDK dependency. Disabled gracefully when `RESEND_API_KEY` is absent. |
| Unit tests | Vitest | Validation, rate limiting, content integrity, route handler. |
| E2E / a11y | Playwright + `@axe-core/playwright` | Chromium, Firefox, WebKit; mobile and desktop viewports. |
| Performance | Lighthouse CLI (run with `npx`, not a dependency) | Measured against the production build. |

Deliberately not used: Framer Motion, GSAP, Three.js, Lenis. The hero visualization is Canvas 2D; smooth scrolling is native (`scroll-behavior`) so that keyboard, find-in-page and assistive tech behave normally.

## Directory structure

```
src/
  proxy.ts                  rejects unknown /work/:slug before rendering (real 404s)
  app/
    layout.tsx              root layout: fonts, metadata, header, footer, cursor, JSON-LD, js flag
    page.tsx                home: composes the sections in order; home canonical
    globals.css             design tokens, base styles, motion system, chrome (cascade layers)
    work/[slug]/            case study pages + per-case social image (prerendered from content)
    api/contact/route.ts    POST contact endpoint
    not-found.tsx           404
    opengraph-image.tsx     home social card
    sitemap.ts robots.ts manifest.ts icon.svg apple-icon.tsx
  components/
    layout/                 SiteHeader, SiteFooter, SkipLink
    sections/               Hero, About, Work, Experience, Skills, Recognition, Contact
    work/                   ProjectRow, ProjectPreview, EarlierWork + Disclosure, CaseSection
    experience/             StepList
    viz/                    TrajectoryField (+ trajectory/engine), ArchitectureFlow, SkillMatrix
    objects/                visual objects: TaskAnatomy, ProjectEmblem, MeasureTape, PublicationSeal,
                            SignalScope (the only client one); see DESIGN.md "Visual objects"
    ui/                     SectionHeader, SmartLink, HashLink, Tag, Magnetic, RevealObserver, Cursor
    contact/                ContactForm, CopyEmail
  content/                  typed content database (profile, experience, projects, skills,
                            recognition, copy): the single source of truth for copy
  lib/                      site URL, nav, structured data, social cards (og.tsx), date format,
                            focus + media helpers, contact validation / rate limit / mail
  styles/                   per-area stylesheets, imported into the components layer
tests/
  unit/                     Vitest
  e2e/                      Playwright (functional, responsive, no-JS, cross-browser)
  a11y/                     axe, keyboard, contrast, SEO and Lighthouse scripts
docs/                       architecture, design, content sources, security, audits, report
```

`docs/research/` holds raw research notes (including findings about private repositories) and is git-ignored on purpose.

## Rendering model

- Every page is prerendered at build time. `/work/[slug]` uses `generateStaticParams` from `src/content/projects.ts`. With Cache Components, the prerendered shell would start a 200 response before the page could call `notFound()`. `src/proxy.ts` therefore rejects unknown slugs first, so they get a real 404.
- **Canonical URL.** `NEXT_PUBLIC_SITE_URL` (or Vercel's production domain) is required. `next build` fails without it (`next.config.ts`), and pages are `noindex` if it is ever missing at runtime.
- Client navigations keep the previous route mounted but hidden (React `<Activity>`, a Cache Components behavior). Effects must therefore clean up, and DOM ids must not be duplicated across routes. `html[data-scroll-behavior="smooth"]` makes route changes jump to the top while in-page anchors scroll smoothly.
- Server Components by default. The client components are small islands: `TrajectoryField`, `Cursor`, `Magnetic`, `RevealObserver`, `SiteHeader` (scroll-spy + mobile menu), `HashLink`, `SkillMatrix`, `ArchitectureFlow`, `ProjectPreview`, `Disclosure` (earlier-work open state), `StepList`, `ContactForm` and `CopyEmail`. They import content from specific modules (`@/content/profile`), not the barrel, to keep bundles small.
- The only dynamic endpoint is `POST /api/contact`.
- With Cache Components, reading the current time in a Server Component needs `'use cache'`; the footer year uses a cached helper.

## Conventions

- Content never lives in components. Components read from `src/content`.
- Every external link uses `rel="noopener noreferrer"` and `target="_blank"` and is marked visually with ↗.
- `dangerouslySetInnerHTML` appears only with static content. It is used for the JSON-LD scripts (site-wide Person/WebSite in the layout, CreativeWork/BreadcrumbList per case study), which are built from content with `<` escaped. It is also used for the inline `js`-flag script, which drops the flag if hydration never happens.
- Motion respects `prefers-reduced-motion: reduce`: reveals are skipped, the canvas renders a static frame, cursor and magnetic effects are disabled.
- Anything hidden for an animation or interaction must be visible without JavaScript. Reveal styles, collapsed steps and panels, and tabbed architecture stages apply only under `html.js`. If JS fails after the flag is set, a 3.5 s failsafe removes it.
- Area stylesheets are imported with `layer(components)`, so Tailwind utilities in markup override component classes.

## Contact endpoint

`POST /api/contact` with JSON `{ name, email, message, website, elapsedMs }`. The form's submit button stays disabled until hydration, so the browser never sends a native (urlencoded) submission.

1. Reject non-JSON (415) and bodies over 32 KB (413). The cap fits the largest valid payload, 5,000 four-byte code points, which a unit test proves. A client abort mid-body returns 400.
2. Reject cross-origin requests by comparing `Origin` to `Host` (403).
3. Rate limit: 5 requests / 10 min per IP, in-memory sliding window (429). Only syntactically valid IPs are used as keys. Best-effort on serverless; see SECURITY.md.
4. Honeypot `website` filled (browser autofill doesn't target that name), or `elapsedMs < 3000`: respond 200 without sending (silent drop).
5. Validate and normalize fields (422 with per-field errors). Control, bidirectional-override and zero-width characters are stripped, and names need two letters.
6. If `RESEND_API_KEY` is unset: 503 `{ error: "unavailable" }`; the form shows the email address instead.
7. Send via Resend with the visitor's address as `reply_to`, never as `from`. All user text goes in the plain-text body only.

Environment variables: see `.env.example`.

## Acceptance criteria

- `npm run build` succeeds with no type or lint errors.
- `npm test` (Vitest) and `npm run test:e2e` (Playwright: Chromium, Firefox, WebKit) pass.
- axe: no serious or critical violations on `/`, every `/work/*` page, and the 404.
- No console errors on any page in any tested browser.
- Lighthouse (mobile, production build): measured and recorded in `docs/REPORT.md`; target ≥ 90 in all four categories.
- Every internal link resolves; every external link returns 2xx/3xx (LinkedIn is login-walled and checked manually).
