# Security

A short guide for maintainers. The full audit, with evidence for every claim here, is [`docs/audits/SECURITY.md`](audits/SECURITY.md). The first pass was on commit `2df605c`, and the regression round on `e00376c` (both 2026-11-26).

## Attack surface

The site is static: every page is prerendered from `src/content/`, and there are no accounts, cookies, database or Server Actions. Request-time code is limited to:
- **`POST /api/contact`**, which forwards a message to the owner through Resend.
- **`src/proxy.ts`**, which lets only the featured case-study slugs through `/work/:slug` and rewrites everything else to a real 404.
- Open Graph image routes, which render static content only.

## Controls in place

### Headers (`next.config.ts`, applied to every route and baked into the build)
- **CSP:** `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `connect-src 'self'`, `img-src 'self' data:`, `worker-src 'self'`, no third-party origins. `upgrade-insecure-requests` is added only when the configured site URL is `https://`.
- **HSTS:** 2 years, `includeSubDomains`, no `preload`.
- **Other headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`, and a `Permissions-Policy` that disables camera, microphone, geolocation, payment and USB. (`interest-cohort` and `browsing-topics` were dropped: current Chromium reports them as unrecognized and logs a console warning on every page.)
- `X-Powered-By` is off.

### Build guard
`next build` fails unless `NEXT_PUBLIC_SITE_URL` or `VERCEL_PROJECT_PRODUCTION_URL` is set, so no production build ships with `localhost` canonicals. Builds without a configured URL (dev, tests) are marked `noindex` and their `robots.txt` disallows everything.

### Rendering
- No user-supplied content is ever rendered as HTML.
- The two `dangerouslySetInnerHTML` uses (`src/app/layout.tsx`) take only a constant string and JSON-LD built from static content. The JSON-LD is escaped with `<` → `\u003c` (`serializeJsonLd`).
- External links go through `SmartLink`, which adds `target="_blank" rel="noopener noreferrer"`.
- Unknown `/work/*` slugs return a real 404 (`src/proxy.ts` allow-list). This covers case variants, encoded characters, long slugs and RSC/prefetch requests.

### Contact endpoint (`src/app/api/contact/route.ts`, `src/lib/contact/*`), in order
1. `Content-Type: application/json` is required (415). A declared body over 32 KB is refused (413).
2. Same-origin check: the `Origin` header is required and must match the host (403). Together with the JSON requirement, this blocks CSRF, because cross-site browsers must preflight and the preflight gets no CORS headers.
3. Per-client rate limit: 5 requests per 10 minutes, in-memory, at most 5,000 tracked keys (429 + `Retry-After`).
   - The key comes from `src/lib/contact/client-ip.ts`. It takes the first `x-forwarded-for` hop, or else `x-real-ip`, and uses it only if it is a plain IP of at most 45 characters with no zone id. IPv4 addresses are used as-is; IPv6 addresses are bucketed by their /64 prefix, so one client can't rotate addresses inside its prefix. Anything else shares one `"unknown"` bucket.
4. The body is streamed with a hard 32 KB cap, even with no `Content-Length` (413). That fits a 5,000-character message of 4-byte characters. A read error or client abort gives 400, and the body must parse as a JSON object (400).
5. Bot traps: a `website` honeypot (a field browser autofill doesn't fill) and a minimum fill time. These requests are dropped silently with a 200.
6. Validation, shared with the browser:
   - Length limits and control-character stripping.
   - Bidi controls, C1 controls and Unicode tag characters are removed from all fields.
   - Zero-width spaces, BOMs, soft hyphens and Hangul fillers are removed from name and email. ZWNJ and ZWJ are kept, because Persian and Indic names need them.
   - `tests/unit/source-hygiene.test.ts` fails if any source file contains a raw invisible or bidi character ("Trojan Source").
   - Names need at least 2 letters.
   - The name is collapsed to one line, so header injection into the subject is impossible.
   - The submit button stays disabled until the page hydrates, so no urlencoded native post is ever sent.
7. Sending: the visitor's address is used only as `reply_to`, and `to`/`from` come from server env. The body is plain text only, with a 10 s timeout. Errors are generic (502/503), and only the status code is logged.
8. Every JSON response is `Cache-Control: no-store`.

### Repository hygiene
- `.env*` is git-ignored, except `.env.example`, which holds no secrets.
- `docs/research/` (notes about private repositories, plus private owner notes) is git-ignored and has never been committed.
- No secrets were found in the working tree or the full git history.
- No source maps are served from `/_next/static`.
- `npm audit` is clean (all deps and `--omit=dev`).
- The lockfile has integrity hashes for every package and registry signatures verify.

## Residual risks and limitations

| Risk | Why it remains | Mitigation |
| --- | --- | --- |
| **Open: unknown-slug social images** (audit SEC-19) | `/work/<anything>/opengraph-image` isn't covered by the proxy matcher. Each new path renders an image (~90 ms) and stores ~41 KB in the route cache. | Extend the proxy matcher to `/work/:slug/:path*`, or `notFound()` in the image route. Until then, it's an abuse/cost vector. |
| CSP allows `'unsafe-inline'` scripts | Nonces require dynamic rendering, which conflicts with full prerendering and Cache Components. So the CSP does not stop injected inline script. | Keep the rule "never render untrusted HTML". If that ever changes, move to nonces (dynamic rendering) first. |
| Rate limit is per serverless instance | An in-memory `Map` isn't shared across instances or regions, and it resets on cold starts. | Add a Vercel Firewall rate-limit rule on `/api/contact` (plan-dependent), or swap `createRateLimiter` for a shared store (Upstash Redis / Vercel KV). Add Turnstile/BotID if spam appears. |
| Rate-limit key is client-influenced | Safe on Vercel, which overwrites `x-forwarded-for`/`x-real-ip`. Under `next start`, Docker or another proxy, clients can rotate valid IPs and bypass the limit. Under those setups, IPv6 zone IDs (`fe80::1%…`) also pass `isIP` at any length (SEC-20). Each IPv6 address counts separately, so one client with a /64 gets many buckets, even on Vercel. | When self-hosting, derive the IP from your own proxy's hop. Reject `%` zone IDs. Key IPv6 by /64 (SEC-02, SEC-20). |
| Bot traps are client-side signals | `elapsedMs` and the honeypot are trivially forged by a targeted bot. | Treat them as noise filters only. Rely on the rate limit and, if needed, a CAPTCHA. |
| Some invisible characters still pass | Hangul filler characters (which count as letters), Unicode tag characters, invisible math operators and C1 controls survive normalization. Homoglyph addresses are accepted. The impact is cosmetic spoofing in the owner's inbox only. | Optional hardening (SEC-23). |
| Résumé PDF shows the phone number | Owner's choice. The site HTML does not show it. | Publish a web résumé without the phone number if desired. |
| Earlier git history | Commits before `e00376c` contain the old owner-notes section and a literal phone number in a test. `e00376c` itself contains security reports that named the external repository in SEC-01. | The repository has no remote yet. Squash or rewrite history before the first public push (see the checklist). |
| Framework | Next.js 16.4 with Cache Components and `proxy.ts` is new. | Watch Next.js security advisories and patch promptly. |

The audit also recorded an issue **outside this repo**, reported to the owner privately (audit SEC-01). Details are kept out of tracked files on purpose.

## Reporting a vulnerability

Email **abhirajg67@gmail.com** with the subject `Security: <short summary>`, or use GitHub's private vulnerability reporting if this repository is on GitHub. Please include steps to reproduce, and don't test against the contact form in ways that send large volumes of mail. Expect an acknowledgement within 7 days. Please don't disclose publicly until a fix is deployed or 90 days have passed, whichever comes first.

## Deployment checklist (Vercel)

- [ ] `NEXT_PUBLIC_SITE_URL` is set to the canonical `https://` origin (the build fails without it, or without `VERCEL_PROJECT_PRODUCTION_URL` on Vercel).
- [ ] `RESEND_API_KEY` is set as a **server-only** variable (never `NEXT_PUBLIC_`), scoped to Production. Use a Resend key with sending-only access.
- [ ] Sending domain is verified in Resend, `CONTACT_FROM_EMAIL` uses it, and SPF, DKIM and DMARC are published. The default `onboarding@resend.dev` only delivers to the Resend account owner.
- [ ] `CONTACT_TO_EMAIL` is set, or the default in `src/content/profile.ts` is correct.
- [ ] Preview deployments are behind Vercel Deployment Protection, or `RESEND_API_KEY` is absent from Preview.
- [ ] Vercel Firewall rate-limit rule is added for `POST /api/contact` (for example, 5 per 10 min per IP), if the plan allows.
- [ ] No proxy (such as Cloudflare) sits in front of Vercel. If one does, revisit how the client IP is derived.
- [ ] After the first deploy:
  - `curl -sI https://<domain>/` shows CSP (including `upgrade-insecure-requests`), HSTS and the other headers.
  - A test message arrives.
  - `/_next/static/**/*.js.map` returns 404.
  - `/work/unknown` returns 404.
- [ ] Don't add HSTS `preload` unless every subdomain serves HTTPS and you intend to submit to hstspreload.org.
- [ ] `npm audit --omit=dev` passes, and Dependabot/Renovate is on for `next`, `react` and `react-dom`.
- [x] Before the first public push: history was squashed into a single commit, so earlier owner notes and the phone-number literal never reached GitHub.
