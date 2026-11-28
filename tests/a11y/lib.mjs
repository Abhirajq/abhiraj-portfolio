// Shared helpers for the accessibility / SEO audit scripts (run with plain `node`, not `playwright test`).
// Target: the production server already running on BASE (default http://localhost:3100).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const BASE = process.env.A11Y_BASE ?? "http://localhost:3100";
export const RESULTS = join(dirname(fileURLToPath(import.meta.url)), "results");

export const PAGES = [
  { name: "home", path: "/" },
  { name: "proving-ground", path: "/work/proving-ground" },
  { name: "task-triad", path: "/work/task-triad" },
  { name: "agent-eval-harness", path: "/work/agent-eval-harness" },
  { name: "404", path: "/work/does-not-exist" },
];

export const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  },
};

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

export async function launch() {
  return chromium.launch({ headless: true });
}

export function save(name, data) {
  mkdirSync(RESULTS, { recursive: true });
  writeFileSync(join(RESULTS, name), JSON.stringify(data, null, 2));
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Scroll the whole page in steps so every [data-reveal] element is revealed, then return to the top. */
export async function revealAll(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = await page.evaluate(() => window.innerHeight);
  for (let y = 0; y < height; y += Math.max(200, Math.floor(vh * 0.6))) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await sleep(120);
  }
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await sleep(400);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await sleep(1500); // longest reveal (mask lines) is 1100ms + stagger
  return page.evaluate(() => document.querySelectorAll("[data-reveal]:not(.is-in)").length);
}

export async function open(page, path, { reveal = true } = {}) {
  const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
  await sleep(2600); // hero entrance (2000ms accent) + idle-started canvas
  const unrevealed = reveal ? await revealAll(page) : null;
  return { status: res?.status(), unrevealed };
}
