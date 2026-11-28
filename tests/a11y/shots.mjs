// Evidence screenshots. Usage: node tests/a11y/shots.mjs → results/shots/*.png
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { RESULTS, VIEWPORTS, launch, open, sleep } from "./lib.mjs";

const dir = join(RESULTS, "shots");
mkdirSync(dir, { recursive: true });
const browser = await launch();

// Mobile hero once the first simulation run has finished (text over canvas).
{
  const ctx = await browser.newContext({ ...VIEWPORTS.mobile });
  const page = await ctx.newPage();
  await open(page, "/", { reveal: false });
  await page.waitForFunction(() => /Episodes/.test(document.querySelector(".trajectory-panel .data-mono")?.textContent ?? ""));
  await page.screenshot({ path: join(dir, "hero-mobile.png") });
  await ctx.close();
}
// Hidden header with a focused header link (desktop, scrolled).
{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await open(page, "/", { reveal: false });
  await page.evaluate(() => window.scrollTo({ top: 3000, behavior: "instant" }));
  await page.mouse.wheel(0, 600);
  await sleep(900);
  await page.evaluate(() => document.querySelector('a[href="#main"]').focus());
  await page.keyboard.press("Tab");
  await sleep(400);
  await page.screenshot({ path: join(dir, "hidden-header-focus.png") });
  // Contact form field rest state.
  const form = page.locator(".contact-form");
  await form.scrollIntoViewIfNeeded();
  await sleep(800);
  await form.screenshot({ path: join(dir, "contact-form.png") });
  await ctx.close();
}
await browser.close();
console.log("saved to", dir);
