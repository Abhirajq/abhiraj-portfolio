// 1.4.13 Content on Hover: do the pointer-triggered overlays obscure text, and can Escape dismiss them?
// Also confirms decorative nodes (footer wordmark, cursor ring) are pruned from the accessibility tree.
// Usage: node tests/a11y/hover-content.mjs → results/hover-content.json
import { VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";

const browser = await launch();
const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
const page = await ctx.newPage();
const out = {};

const overlap = (sel) =>
  page.evaluate((sel) => {
    const o = document.querySelector(sel).getBoundingClientRect();
    const hits = [];
    for (const el of document.querySelectorAll("main p, main h1 span, main h3, main dd, main dt, main a, main .work-row-tags span")) {
      if (el.closest(sel) || el.closest("[aria-hidden=true]")) continue;
      const r = el.getBoundingClientRect();
      const ix = Math.max(0, Math.min(o.right, r.right) - Math.max(o.left, r.left));
      const iy = Math.max(0, Math.min(o.bottom, r.bottom) - Math.max(o.top, r.top));
      if (ix * iy > 40) hits.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}" (${Math.round(ix * iy)}px²)`);
    }
    return { rect: [Math.round(o.left), Math.round(o.top), Math.round(o.width), Math.round(o.height)], obscures: hits.slice(0, 8) };
  }, sel);

// Project preview panel.
await open(page, "/");
const row = page.locator('li[data-preview-slug="proving-ground"]');
await row.scrollIntoViewIfNeeded();
const box = await row.boundingBox();
await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5, { steps: 8 });
await sleep(700);
const previewShown = await page.evaluate(() => document.querySelector(".preview-panel").dataset.active);
const previewOverlap = await overlap(".preview-panel");
await page.keyboard.press("Escape");
await sleep(400);
const previewAfterEsc = await page.evaluate(() => document.querySelector(".preview-panel").dataset.active);
out.preview = { shown: previewShown, ...previewOverlap, stillShownAfterEscape: previewAfterEsc };
console.log("preview panel:", JSON.stringify(out.preview));

// Hero trajectory tip: hover along the canvas until a tip appears.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await page.waitForFunction(() => /Episodes/.test(document.querySelector(".trajectory-panel .data-mono")?.textContent ?? ""), null, { timeout: 20000 });
let tipShown = "false";
for (let y = 180; y < 760 && tipShown !== "true"; y += 13) {
  for (let x = 560; x < 1400 && tipShown !== "true"; x += 13) {
    await page.mouse.move(x, y);
    tipShown = await page.evaluate(() => document.querySelector(".trajectory-tip").dataset.show);
  }
}
await sleep(300);
const tipOverlap = await overlap(".trajectory-tip");
await page.keyboard.press("Escape");
await sleep(300);
const tipAfterEsc = await page.evaluate(() => document.querySelector(".trajectory-tip").dataset.show);
out.trajectoryTip = { shown: tipShown, ...tipOverlap, stillShownAfterEscape: tipAfterEsc };
console.log("trajectory tip:", JSON.stringify(out.trajectoryTip));

// Accessibility tree: decorative nodes pruned?
const cdp = await ctx.newCDPSession(page);
await cdp.send("DOM.getDocument", { depth: -1 });
const check = async (selector) => {
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
  return { selector, ignored: nodes[0]?.ignored, reasons: nodes[0]?.ignoredReasons?.map((r) => r.name) };
};
out.axPruned = [await check(".footer-wordmark"), await check(".cursor-ring"), await check(".preview-panel"), await check(".trajectory-tip"), await check(".contact-hp input")];
console.log("AX pruned:", JSON.stringify(out.axPruned));

save("hover-content.json", out);
await browser.close();
