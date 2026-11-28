// Lists elements whose content overflows an overflow:hidden/clip box at default spacing (desktop home),
// and screenshots the hero + 404 heading at 320×256 to confirm the .line masks don't cut glyphs.
// Usage: node tests/a11y/clip-check.mjs
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { RESULTS, VIEWPORTS, launch, open, sleep } from "./lib.mjs";

mkdirSync(join(RESULTS, "shots"), { recursive: true });
const browser = await launch();
let ctx = await browser.newContext({ ...VIEWPORTS.desktop });
let page = await ctx.newPage();
await open(page, "/");
const clipped = await page.evaluate(() =>
  [...document.querySelectorAll("body *")]
    .filter((el) => {
      const cs = getComputedStyle(el);
      return (
        /(hidden|clip)/.test(cs.overflowX + cs.overflowY) &&
        el.clientHeight > 0 &&
        el.textContent.trim() &&
        (el.scrollWidth - el.clientWidth > 1 || el.scrollHeight - el.clientHeight > 1) &&
        !el.closest("[aria-hidden=true],.sr-only")
      );
    })
    .map(
      (el) =>
        `${el.tagName}.${el.className.toString().split(" ").slice(0, 2).join(".")} clip-margin=${getComputedStyle(el).overflowClipMargin} ${el.scrollWidth}x${el.scrollHeight}>${el.clientWidth}x${el.clientHeight} "${el.textContent.trim().slice(0, 25)}"`,
    ),
);
console.log(clipped.join("\n"));
await ctx.close();

// Reflow screenshots: the fast path is enough here (no full reveal pass needed for the top of the page).
ctx = await browser.newContext({ viewport: { width: 320, height: 256 }, deviceScaleFactor: 2 });
page = await ctx.newPage();
await open(page, "/", { reveal: false });
await page.evaluate(() => window.scrollTo({ top: 150, behavior: "instant" }));
await sleep(500);
await page.screenshot({ path: join(RESULTS, "shots", "reflow-320-hero.png") });
await open(page, "/work/does-not-exist", { reveal: false });
await page.evaluate(() => window.scrollTo({ top: 120, behavior: "instant" }));
await sleep(500);
await page.screenshot({ path: join(RESULTS, "shots", "reflow-320-404.png") });
await browser.close();
console.log("screenshots saved");
