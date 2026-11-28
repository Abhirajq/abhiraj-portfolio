// Focus entering the auto-hiding header after the page has been scrolled.
//  A: keyboard-only (PageDown ×4, then Tab ×9)
//  B: wheel/trackpad scroll (mouse.wheel ×4), then Tab ×9 — mixed input, magnifier and switch users
// Usage: node tests/a11y/pagedown-focus.mjs → results/pagedown-focus.json
import { VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";
const browser = await launch();
const out = {};
for (const variant of ["A-pagedown", "B-wheel"]) {
  for (const path of ["/", "/work/proving-ground"]) {
    const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
    const page = await ctx.newPage();
    await open(page, path, { reveal: false });
    for (let i = 0; i < 4; i++) {
      if (variant === "A-pagedown") await page.keyboard.press("PageDown");
      else {
        await page.mouse.move(700, 600);
        await page.mouse.wheel(0, 700);
      }
      await sleep(800);
    }
    const before = await page.evaluate(() => document.querySelector(".site-header").dataset.hidden);
    const rows = [];
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press("Tab");
      await sleep(900);
      rows.push(
        await page.evaluate(() => {
          const a = document.activeElement;
          const r = a.getBoundingClientRect();
          return {
            focused: (a.getAttribute("aria-label") || a.textContent).trim().slice(0, 28),
            inHeader: !!a.closest(".site-header"),
            headerHidden: document.querySelector(".site-header").dataset.hidden,
            rectTop: Math.round(r.top),
            onScreen: r.bottom > 0 && r.top < innerHeight,
            scrollY: Math.round(scrollY),
          };
        }),
      );
    }
    const invisible = rows.filter((r) => !r.onScreen).length;
    out[`${variant} ${path}`] = { headerHiddenBeforeTab: before, invisibleFocusStops: invisible, rows };
    console.log(`${variant} ${path}: header hidden before Tab=${before}; invisible focus stops=${invisible}`);
    for (const r of rows) console.log("   ", JSON.stringify(r));
    await ctx.close();
  }
}
save("pagedown-focus.json", out);
await browser.close();
