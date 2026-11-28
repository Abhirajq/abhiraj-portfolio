# Abhiraj Govind: portfolio

Personal site of Abhiraj Govind, a software engineer building environments, trajectory pipelines and verifiers for training and evaluating AI agents.

The organizing idea is **measured, never claimed**. Every fact on the site lives in a typed content database (`src/content/`) and is traced to its source in [`docs/CONTENT_SOURCES.md`](docs/CONTENT_SOURCES.md). Skills are shown as a skill × evidence matrix rather than self-rated bars, and no metric appears unless something verifies it.

## Stack

Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · TypeScript (strict) · Tailwind CSS 4 · `next/font` (Archivo, JetBrains Mono) · Vitest · Playwright + axe-core.

There are no animation, 3D or UI libraries. The hero visualization is Canvas 2D, and page transitions use React's `<ViewTransition>`. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains why.

## Getting started

Requires Node.js 20.9+ (developed on Node 24).

```bash
npm install
npm run dev                  # http://localhost:3000
```

A **production build requires a canonical URL**, because it is baked into canonical links, Open Graph tags, JSON-LD and the sitemap. `next build` fails without one, so localhost URLs can't ship by accident. On Vercel the production domain is used automatically. For a local production build, create `.env.local`:

```bash
echo NEXT_PUBLIC_SITE_URL=http://localhost:3000 > .env.local
npm run build && npm start
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests (Vitest), run through `scripts/vitest.mjs` (see the comment there) |
| `npm run test:e2e` | End-to-end, responsive and accessibility tests (Playwright: Chromium, Firefox, WebKit, mobile, tablet). Reuses a server on :3100 if one is running, otherwise builds and starts one. |

First-time Playwright setup: `npx playwright install chromium firefox webkit`.

## Environment variables

See [`.env.example`](.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | For builds (outside Vercel) | Canonical URL for metadata, sitemap, robots and JSON-LD. `next build` fails without it, except on Vercel, where the production domain is used. Use `https://`: browsers are told to upgrade insecure requests only on https origins. |
| `RESEND_API_KEY` | For the form | Enables email delivery. Without it, `/api/contact` returns 503 and the form shows the email address instead. |
| `CONTACT_TO_EMAIL` | No | Delivery address. Defaults to the profile email. |
| `CONTACT_FROM_EMAIL` | Recommended | Sender on a Resend-verified domain. The default `onboarding@resend.dev` only delivers to the Resend account owner. |

## Editing content

All copy is in `src/content/`:

| File | Contains |
| --- | --- |
| `profile.ts` | Name, headline, links, résumé file, About section |
| `experience.ts` | Roles and milestones |
| `projects.ts` | Case studies (featured) and earlier work |
| `skills.ts` | Skill groups and the evidence each skill points to |
| `recognition.ts` | Publication, milestones, education |

Types in `types.ts` keep references honest. A skill's evidence must be a known source, and a role's projects must be known slugs; `tests/unit/content.test.ts` enforces this. When you add or change a claim, update `docs/CONTENT_SOURCES.md` with its source.

To replace the résumé, overwrite `public/Abhiraj_Govind_Resume.pdf` (or change `profile.resume`).

## Project structure

```
src/app/          routes, metadata files (OG image, sitemap, robots, manifest, icons), /api/contact
src/components/   layout chrome, sections, case-study parts, visualizations, UI primitives
src/content/      typed content database
src/lib/          site config, structured data, date formatting, contact validation/rate limit/mailer
src/styles/       per-area stylesheets imported by src/app/globals.css (tokens live there)
tests/unit/       Vitest
tests/e2e/        Playwright
docs/             architecture, design system, content sources, security, audits, final report
```

## Deployment (Vercel)

1. Push the repository to GitHub and import it in Vercel (framework preset: Next.js; no build settings to change).
2. Set `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` and optionally `CONTACT_TO_EMAIL` for the Production environment.
3. In Resend, verify the sending domain used by `CONTACT_FROM_EMAIL`.
4. Deploy, then check `/`, `/work/proving-ground`, `/sitemap.xml`, `/robots.txt` and `/opengraph-image`, and send a test message from the contact form.

Security headers (CSP, HSTS and others) are set in `next.config.ts`. See [`docs/SECURITY.md`](docs/SECURITY.md) for the controls and residual risks.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): stack, rendering model, conventions, contact endpoint, acceptance criteria
- [`docs/DESIGN.md`](docs/DESIGN.md): design system: color, type, grid, motion, signature interactions
- [`docs/CONTENT_SOURCES.md`](docs/CONTENT_SOURCES.md): every claim and its source; items awaiting the owner's confirmation
- [`docs/SECURITY.md`](docs/SECURITY.md): security controls, residual risks, deployment checklist
- [`docs/audits/`](docs/audits/): independent QA, security, accessibility/SEO, performance and code-review reports
- [`docs/REPORT.md`](docs/REPORT.md): final engineering report

## License

Code: all rights reserved by the author unless a license is added. Fonts in `assets/fonts/` are under the SIL Open Font License (see the included license files).
