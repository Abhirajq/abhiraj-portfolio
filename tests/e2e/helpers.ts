import { test as base, expect, type Page, type TestInfo } from "@playwright/test";

/** Something that went wrong in the browser while a test ran. */
export interface Issue {
  kind: "console.error" | "pageerror" | "http" | "requestfailed";
  text: string;
}

export const PAGES = ["/", "/work/proving-ground", "/work/task-triad", "/work/agent-eval-harness"] as const;
export const NOT_FOUND_PATHS = ["/work/does-not-exist", "/work/multimodal-rag", "/work/audio-deepfake"] as const;

/**
 * `issues` collects console errors, uncaught page errors, failed subrequests and 4xx/5xx
 * subresponses for the current page. Tests that care call `expectNoIssues`.
 */
export const test = base.extend<{ issues: Issue[] }>({
  /**
   * QA_STRIP_UIR=1 removes only the `upgrade-insecure-requests` CSP directive from document
   * responses. WebKit applies it to http://localhost, so every script, stylesheet and font is
   * requested over https and fails (defect QA-01). The workaround lets the rest of the suite
   * exercise WebKit; without it, the suite tests the site exactly as shipped.
   */
  page: async ({ page }, use) => {
    if (process.env.QA_STRIP_UIR === "1") {
      // Only page URLs are intercepted; RSC fetches (?_rsc=), static assets and the API pass untouched.
      const isPageUrl = (url: URL) =>
        url.origin === "http://localhost:3100" &&
        !url.searchParams.has("_rsc") &&
        !url.pathname.startsWith("/_next/") &&
        !url.pathname.startsWith("/api/") &&
        !/\.[a-z0-9]+$/i.test(url.pathname);
      await page.route(isPageUrl, async (route) => {
        const req = route.request();
        if (req.resourceType() !== "document" || req.headers()["rsc"]) return route.fallback();
        const response = await route.fetch();
        const headers = { ...response.headers() };
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === "content-security-policy") {
            headers[key] = headers[key].replace(/;\s*upgrade-insecure-requests/i, "");
          }
        }
        await route.fulfill({ response, headers });
      });
    }
    await use(page);
  },
  issues: async ({ page }, use) => {
    const issues: Issue[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") issues.push({ kind: "console.error", text: msg.text() });
    });
    page.on("pageerror", (err) => issues.push({ kind: "pageerror", text: `${err.name}: ${err.message}` }));
    page.on("response", (res) => {
      if (res.status() >= 400) issues.push({ kind: "http", text: `${res.status()} ${res.request().method()} ${res.url()}` });
    });
    page.on("requestfailed", (req) => {
      const failure = req.failure()?.errorText ?? "";
      // Cancelled prefetches/navigations are normal browser behavior, not defects.
      if (/ERR_ABORTED|NS_BINDING_ABORTED|cancelled|Load request cancelled/i.test(failure)) return;
      issues.push({ kind: "requestfailed", text: `${failure} ${req.method()} ${req.url()}` });
    });
    await use(issues);
  },
});

export { expect };

/**
 * Assert no issues. `allow` lists regexes for issues that are expected in this test
 * (for example, the document's own 404 on the not-found page).
 */
export function expectNoIssues(issues: Issue[], allow: RegExp[] = []) {
  const real = issues.filter((i) => !allow.some((re) => re.test(i.text)));
  expect(real, `Browser issues:\n${real.map((i) => `${i.kind}: ${i.text}`).join("\n")}`).toEqual([]);
}

/** Wait until React has hydrated the element (it carries React's internal props key). */
export async function waitForHydration(page: Page, selector = "#site-menu", timeout = 30_000) {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps") || k.startsWith("__reactFiber"));
    },
    selector,
    { timeout },
  );
}

/** Instant scroll (the site sets scroll-behavior: smooth). */
export async function scrollToY(page: Page, y: number) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" as ScrollBehavior }), y);
}

/** Scroll through the whole page in steps so every IntersectionObserver fires. */
export async function scrollThrough(page: Page, step = 600) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += step) {
    await scrollToY(page, y);
    await page.waitForTimeout(40);
  }
  await scrollToY(page, height);
  await page.waitForTimeout(300);
}

/** Bounding-box top of an element relative to the viewport. */
export async function topOf(page: Page, selector: string) {
  return page.evaluate((sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? NaN, selector);
}

/** Expect the section to have been scrolled to (top of the element near the top of the viewport). */
export async function expectScrolledTo(page: Page, selector: string) {
  await expect
    .poll(async () => {
      const t = await topOf(page, selector);
      return t > -40 && t < 200;
    }, { timeout: 10_000, message: `${selector} should be scrolled near the top of the viewport` })
    .toBe(true);
}

export function isMobileProject(testInfo: TestInfo) {
  return /mobile/.test(testInfo.project.name);
}

export function isChromium(testInfo: TestInfo) {
  return testInfo.project.use.browserName === "chromium" || testInfo.project.use.defaultBrowserType === "chromium";
}

/**
 * Text that a sighted visitor should be able to read but can't: visible text whose effective opacity
 * is below 1 or whose glyphs sit translated out of a clipping line mask. Ignores aria-hidden, inert,
 * closed dialogs, display:none, and screen-reader-only text.
 */
export async function findHiddenText(page: Page, root = "main", viewportOnly = false) {
  return page.evaluate(([rootSel, onlyInView]) => {
    const out: string[] = [];
    const rootEl = document.querySelector(rootSel);
    if (!rootEl) return ["root not found"];
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent?.trim();
      const el = n.parentElement;
      if (!text || !el || seen.has(el)) continue;
      seen.add(el);
      if (el.closest("[aria-hidden='true'], [inert], dialog:not([open]), .sr-only, noscript, script, style")) continue;
      // Content of a visually collapsed accordion panel is hidden on purpose (and visibility:hidden,
      // so not focusable even before hydration adds inert). Without JS (no html.js) panels are open
      // and still checked.
      if (el.closest("html.js .earlier-item:not([data-open='true']) .earlier-panel")) continue;
      // Disabled controls are intentionally dimmed (e.g. the submit button before hydration / without JS).
      if (el.closest(":disabled")) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue; // display:none
      if (onlyInView) {
        // Reveals trigger with rootMargin -8% at the bottom (RevealObserver), so only judge elements
        // whose reveal host starts in the top 90% of the viewport.
        const host = (el.closest("[data-reveal]") ?? el).getBoundingClientRect();
        if (rect.bottom < 0 || host.top > window.innerHeight * 0.9) continue;
      }
      let opacity = 1;
      let hiddenByVisibility = false;
      for (let a: Element | null = el; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        opacity *= Number(cs.opacity);
        if (cs.visibility === "hidden") hiddenByVisibility = true;
      }
      // Glyphs pushed out of a .line mask (translateY ~105%) are invisible even at full opacity.
      let masked = false;
      const line = el.closest(".line");
      if (line) {
        const inner = line.firstElementChild as HTMLElement | null;
        if (inner) {
          const lr = line.getBoundingClientRect();
          const ir = inner.getBoundingClientRect();
          if (ir.top > lr.top + lr.height * 0.5) masked = true;
        }
      }
      if (opacity < 0.98 || hiddenByVisibility || masked) {
        out.push(`${el.tagName.toLowerCase()}.${(el.className || "").toString().slice(0, 40)} opacity=${opacity.toFixed(2)}${masked ? " masked" : ""}${hiddenByVisibility ? " visibility:hidden" : ""}: "${text.slice(0, 60)}"`);
      }
    }
    return out;
  }, [root, viewportOnly] as const);
}

/**
 * Text whose line boxes extend past the viewport horizontally (clipped or causing scroll),
 * excluding aria-hidden decoration and text inside horizontally scrollable containers.
 */
export async function findTextOutsideViewport(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent?.trim();
      const el = n.parentElement;
      if (!text || !el) continue;
      if (el.closest("[aria-hidden='true'], dialog:not([open]), .sr-only, script, style, noscript")) continue;
      let scroller = false;
      for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
        const ox = getComputedStyle(a).overflowX;
        if (ox === "auto" || ox === "scroll") {
          scroller = true;
          break;
        }
      }
      if (scroller) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of Array.from(range.getClientRects())) {
        if (r.width === 0) continue;
        if (r.right > vw + 1 || r.left < -1) {
          out.push(`${el.tagName.toLowerCase()}.${(el.className || "").toString().slice(0, 40)} [${Math.round(r.left)}..${Math.round(r.right)} of ${vw}]: "${text.slice(0, 50)}"`);
          break;
        }
      }
    }
    return out;
  });
}
