// Target size (2.5.8), reflow at 320 CSS px (1.4.10), text spacing (1.4.12).
// Usage: node tests/a11y/layout.mjs → results/layout.json
import { PAGES, VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";

const browser = await launch();
const out = { targets: {}, reflow: {}, spacing: {} };

/** In-page: WCAG 2.5.8 check with the spacing and inline exceptions. */
function targetSize() {
  const sel = "a[href], button, input:not([type=hidden]), textarea, select, summary, [role=tab], [tabindex='0']";
  const els = [...document.querySelectorAll(sel)].filter((e) => {
    if (e.closest("[inert],[aria-hidden=true],dialog:not([open])")) return false;
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility === "visible" && !e.classList.contains("sr-only") && !(e.matches('a[href="#main"]'));
  });
  const rects = els.map((e) => e.getBoundingClientRect());
  const small = els.map((e, i) => rects[i].width < 24 || rects[i].height < 24);
  const center = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  const distToRect = ([x, y], r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  const fails = [];
  els.forEach((e, i) => {
    if (!small[i]) return;
    // Inline exception: link inside a sentence (parent has other text).
    const parentText = e.parentElement?.textContent.replace(e.textContent, "").trim() ?? "";
    const inline = getComputedStyle(e).display === "inline" && parentText.length > 20;
    const c = center(rects[i]);
    let conflict = null;
    els.forEach((o, j) => {
      if (i === j || conflict) return;
      if (distToRect(c, rects[j]) < 12) conflict = o;
      else if (small[j] && Math.hypot(c[0] - center(rects[j])[0], c[1] - center(rects[j])[1]) < 24) conflict = o;
    });
    if (!inline && conflict) {
      fails.push({
        el: `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 30)}"`,
        size: `${Math.round(rects[i].width)}×${Math.round(rects[i].height)}`,
        conflictsWith: `${conflict.tagName.toLowerCase()} "${(conflict.getAttribute("aria-label") || conflict.textContent).trim().slice(0, 30)}"`,
      });
    }
  });
  const undersized = els
    .filter((_, i) => small[i])
    .map((e) => `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 24)}" ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`);
  return { targets: els.length, undersized, fails };
}

/** In-page: content wider than the viewport, and text clipped by overflow containers. */
function overflowReport() {
  const vw = document.documentElement.clientWidth;
  const wide = [];
  const clipped = [];
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest("[aria-hidden=true], .sr-only, script, style, [inert], dialog:not([open])")) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility !== "visible") continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText && (r.right > vw + 1 || r.left < -1)) wide.push(`${el.tagName.toLowerCase()}.${el.className?.toString().split(" ")[0]} "${el.textContent.trim().slice(0, 30)}" [${Math.round(r.left)}–${Math.round(r.right)}]`);
    if (/(hidden|clip)/.test(cs.overflowX + cs.overflowY) && el.textContent.trim()) {
      const over = el.scrollWidth - el.clientWidth > 1 || el.scrollHeight - el.clientHeight > 1;
      if (over && el.clientHeight > 0) {
        clipped.push(`${el.tagName.toLowerCase()}.${el.className?.toString().split(" ")[0]} "${el.textContent.trim().slice(0, 30)}" scroll ${el.scrollWidth}×${el.scrollHeight} > client ${el.clientWidth}×${el.clientHeight}`);
      }
    }
  }
  return {
    viewport: vw,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    headerHeight: Math.round(document.querySelector(".site-header").getBoundingClientRect().height),
    wide: wide.slice(0, 25),
    wideCount: wide.length,
    clipped: clipped.slice(0, 25),
    clippedCount: clipped.length,
  };
}

const SPACING = `*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}`;

// 1. Target size
for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  const ctx = await browser.newContext({ ...vp });
  const page = await ctx.newPage();
  for (const p of PAGES.slice(0, 2)) {
    await open(page, p.path);
    const r = await page.evaluate(targetSize);
    out.targets[`${p.name}@${vpName}`] = r;
    console.log(`targets ${p.name}@${vpName}: ${r.targets} targets, ${r.undersized.length} under 24px, ${r.fails.length} fail 2.5.8`);
    for (const f of r.fails) console.log("    ✗", JSON.stringify(f));
  }
  await ctx.close();
}

// 2. Reflow: 1280×1024 at 400% → 320×256 CSS px.
{
  const ctx = await browser.newContext({ viewport: { width: 320, height: 256 }, deviceScaleFactor: 4 });
  const page = await ctx.newPage();
  for (const p of PAGES) {
    await open(page, p.path);
    const r = await page.evaluate(overflowReport);
    out.reflow[p.name] = r;
    console.log(`reflow ${p.name}: docScrollWidth=${r.docScrollWidth} (vw ${r.viewport}) wide=${r.wideCount} clipped=${r.clippedCount} header=${r.headerHeight}px of 256`);
    for (const w of r.wide) console.log("    wide", w);
    for (const c of r.clipped) console.log("    clip", c);
  }
  // Menu dialog at 320×256: are all items reachable?
  await open(page, "/", { reveal: false });
  await page.getByRole("button", { name: "Menu" }).click();
  await sleep(800);
  out.reflow.menu = await page.evaluate(() => {
    const d = document.getElementById("site-menu");
    const cs = getComputedStyle(d);
    const items = [...d.querySelectorAll("a,button")].map((a) => Math.round(a.getBoundingClientRect().bottom));
    return { overflowY: cs.overflowY, clientHeight: d.clientHeight, scrollHeight: d.scrollHeight, itemBottoms: items };
  });
  console.log("reflow menu:", JSON.stringify(out.reflow.menu));
  // Can the last menu item be reached by keyboard and is it scrolled into view?
  const last = page.locator("#site-menu a").last();
  await last.focus();
  await sleep(300);
  out.reflow.menuLastFocused = await last.evaluate((a) => {
    const r = a.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), onScreen: r.top >= 0 && r.bottom <= innerHeight };
  });
  console.log("reflow menu last item focused:", JSON.stringify(out.reflow.menuLastFocused));
  await ctx.close();
}

// 3. Text spacing (1.4.12): compare clipping before/after the override.
for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  const ctx = await browser.newContext({ ...vp });
  const page = await ctx.newPage();
  for (const p of PAGES.slice(0, 2)) {
    await open(page, p.path);
    const base = await page.evaluate(overflowReport);
    await page.addStyleTag({ content: SPACING });
    await sleep(800);
    const after = await page.evaluate(overflowReport);
    const newClips = after.clipped.filter((c) => !base.clipped.some((b) => b.split(" scroll")[0] === c.split(" scroll")[0]));
    const newWide = after.wide.filter((c) => !base.wide.some((b) => b.split(" [")[0] === c.split(" [")[0]));
    out.spacing[`${p.name}@${vpName}`] = { baseClipped: base.clippedCount, afterClipped: after.clippedCount, newClips, newWide, docScrollWidth: after.docScrollWidth };
    console.log(`spacing ${p.name}@${vpName}: clipped ${base.clippedCount}→${after.clippedCount}, new clips ${newClips.length}, new wide ${newWide.length}, scrollWidth ${after.docScrollWidth}`);
    for (const c of newClips) console.log("    clip", c);
    for (const c of newWide) console.log("    wide", c);
  }
  await ctx.close();
}

save("layout.json", out);
await browser.close();
