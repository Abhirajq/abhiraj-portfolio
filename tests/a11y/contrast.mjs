// Rendered contrast audit.
// For every visible text run: computed foreground (incl. alpha × ancestor opacity) against
//  (a) the computed background chain and (b) the actual painted pixels behind the text
//      (screenshot with all text made transparent, sampled inside the text's own client rects).
// Plus non-text UI component colours (1.4.11) and focus-ring contrast.
// Usage: node tests/a11y/contrast.mjs → results/contrast.json
import { VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";

const TARGETS = [
  ["home", "/", "desktop"],
  ["home", "/", "mobile"],
  ["proving-ground", "/work/proving-ground", "desktop"],
  ["proving-ground", "/work/proving-ground", "mobile"],
  ["404", "/work/does-not-exist", "desktop"],
];

const HIDE_TEXT = `*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;text-decoration-color:transparent!important}`;

/** In-page: collect text runs fully inside the viewport band [top, bottom). */
function collect([bandTop, bandBottom, onlyHeader]) {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bot) => ({
    r: top.r * top.a + bot.r * (1 - top.a),
    g: top.g * top.a + bot.g * (1 - top.a),
    b: top.b * top.a + bot.b * (1 - top.a),
    a: 1,
  });
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (el.closest("script,style,noscript,canvas,.sr-only,[hidden]")) continue;
    if (el.closest(".cursor-ring, .trajectory-tip")) continue; // pointer-only overlays
    const inHeader = !!el.closest(".site-header");
    if (onlyHeader !== inHeader) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility !== "visible" || cs.display === "none") continue;
    // Tight boxes: client rects of this element's own text nodes.
    const rects = [];
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.width > 1 && r.height > 1) rects.push([r.left, r.top, r.width, r.height]);
    }
    if (!rects.length) continue;
    const top = Math.min(...rects.map((r) => r[1]));
    const bottom = Math.max(...rects.map((r) => r[1] + r[3]));
    if (top < bandTop || bottom > bandBottom) continue;
    if (rects.some((r) => r[0] < 0 || r[0] + r[2] > innerWidth)) continue;
    let opacity = 1;
    let bg = null;
    let bgImage = false;
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      opacity *= parseFloat(s.opacity);
      if (s.backgroundImage !== "none" && !n.classList.contains("link-underline")) bgImage = true;
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) layers.push(c);
    }
    if (opacity < 0.05) continue;
    bg = { r: 12, g: 12, b: 11, a: 1 }; // html background (ink)
    for (const l of layers.reverse()) bg = over(l, bg);
    const fg = parse(cs.color);
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10);
    out.push({
      text: t.textContent.trim().replace(/\s+/g, " ").slice(0, 50),
      sel: el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""),
      fg,
      opacity: Math.round(opacity * 1000) / 1000,
      bg,
      bgImage,
      size,
      weight,
      large: size >= 24 || (size >= 18.66 && weight >= 700),
      ariaHidden: !!el.closest("[aria-hidden=true]"),
      rects,
    });
  }
  return out;
}

/** In-page: sample the text-hidden screenshot inside each run's rects; worst-case contrast per run. */
async function sample([b64, runs]) {
  const img = new Image();
  img.src = "data:image/png;base64," + b64;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const lin = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return runs.map((run) => {
    const a = run.fg.a * run.opacity;
    const ratios = [];
    let brightest = null;
    let brightL = -1;
    for (const [x, y, w, h] of run.rects) {
      const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(img.width, Math.ceil(x + w)), y1 = Math.min(img.height, Math.ceil(y + h));
      if (x1 <= x0 || y1 <= y0) continue;
      const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 6000)));
      for (let yy = 0; yy < y1 - y0; yy += step) {
        for (let xx = 0; xx < x1 - x0; xx += step) {
          const i = (yy * (x1 - x0) + xx) * 4;
          const br = d[i], bgc = d[i + 1], bb = d[i + 2];
          const fr = run.fg.r * a + br * (1 - a), fgc = run.fg.g * a + bgc * (1 - a), fb = run.fg.b * a + bb * (1 - a);
          const lb = L(br, bgc, bb);
          ratios.push(ratio(L(fr, fgc, fb), lb));
          if (lb > brightL) {
            brightL = lb;
            brightest = `rgb(${br},${bgc},${bb})`;
          }
        }
      }
    }
    ratios.sort((p, q) => p - q);
    const pick = (q) => (ratios.length ? Math.round(ratios[Math.min(ratios.length - 1, Math.floor(q * ratios.length))] * 100) / 100 : null);
    // Computed-colour ratio (solid background chain).
    const fgc = { r: run.fg.r * a + run.bg.r * (1 - a), g: run.fg.g * a + run.bg.g * (1 - a), b: run.fg.b * a + run.bg.b * (1 - a) };
    const computed = Math.round(ratio(L(fgc.r, fgc.g, fgc.b), L(run.bg.r, run.bg.g, run.bg.b)) * 100) / 100;
    return { ...run, rects: undefined, computed, pixMin: pick(0), pixP02: pick(0.02), pixMedian: pick(0.5), brightestBg: brightest, samples: ratios.length };
  });
}

function nonText() {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lin = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const L = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (a, b) => Math.round(((Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05)) * 100) / 100;
  const bgOf = (el) => {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    return { r: 12, g: 12, b: 11, a: 1 };
  };
  const rows = [];
  const add = (label, sel, prop, meaning) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const cs = getComputedStyle(el);
    const col = parse(cs[prop]);
    if (!col) return;
    const bg = bgOf(el);
    rows.push({ label, sel, prop, value: cs[prop], against: `rgb(${bg.r},${bg.g},${bg.b})`, ratio: ratio(col, bg), meaning });
  };
  add("Contact input underline (rest)", ".contact-input", "borderBottomColor", "only visual boundary of the text field");
  add("Contact input underline (invalid)", ".contact-field[data-invalid=true] .contact-input", "borderBottomColor", "error state");
  add("Ghost button border", ".btn-ghost", "borderTopColor", "button boundary (label text present)");
  add("Re-run button border", ".trajectory-rerun", "borderTopColor", "button boundary (label text present)");
  add("Tag border", ".work-row-tags > span", "borderTopColor", "decorative chip outline");
  add("Arch marker – todo (ring)", ".arch-node[data-state=todo] .arch-marker", "borderTopColor", "stage not yet reached");
  add("Arch marker – done (fill)", ".arch-node[data-state=done] .arch-marker", "backgroundColor", "stage passed");
  add("Arch marker – active (fill)", ".arch-node[data-state=active] .arch-marker", "backgroundColor", "selected stage");
  add("Arch track", ".arch-track", "backgroundColor", "connector");
  add("Matrix dot – used (fill)", ".matrix .matrix-dot[data-status=used]", "backgroundColor", "skill used in source");
  add("Matrix dot – résumé (ring)", ".matrix .matrix-dot[data-status=resume]", "borderTopColor", "listed on résumé only");
  add("Matrix dot – none", ".matrix .matrix-dot[data-status=none]", "backgroundColor", "absence (decorative)");
  add("Selected-skill bar", ".matrix-skill[aria-pressed=true]", "color", "selected row text");
  add("Earlier-work toggle", ".earlier-toggle", "borderTopColor", "expand/collapse affordance");
  add("Focus ring colour", "a", "outlineColor", "focus indicator (when :focus-visible)");
  return rows;
}

const browser = await launch();
const results = {};
for (const [name, path, vpName] of TARGETS) {
  const ctx = await browser.newContext({ ...VIEWPORTS[vpName] });
  const page = await ctx.newPage();
  await open(page, path);
  if (name === "home") {
    // Wait for the first simulation run to finish so the canvas is at its densest.
    await page.waitForFunction(() => /Episodes/.test(document.querySelector(".trajectory-panel .data-mono")?.textContent ?? ""), null, { timeout: 20000 });
  }
  const vh = await page.evaluate(() => innerHeight);
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const all = [];
  const runStep = async (onlyHeader, bandTop) => {
    const runs = await page.evaluate(collect, [bandTop, vh, onlyHeader]);
    const style = await page.addStyleTag({ content: HIDE_TEXT });
    await sleep(60);
    const shot = await page.screenshot({ scale: "css", animations: "disabled", caret: "hide" });
    await style.evaluate((s) => s.remove());
    const measured = await page.evaluate(sample, [shot.toString("base64"), runs]);
    all.push(...measured);
  };
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await sleep(700);
  await runStep(true, 0);
  const seen = new Set();
  for (let y = 0; y < total; y += Math.floor(vh * 0.55)) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await sleep(700); // header hide transition
    const before = all.length;
    await runStep(false, y === 0 ? 0 : 90);
    // De-duplicate runs measured at several steps.
    const fresh = all.splice(before).filter((r) => {
      const k = r.sel + "|" + r.text;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    all.push(...fresh);
  }
  if (name === "home" || name === "proving-ground") results[`nonText:${name}@${vpName}`] = await page.evaluate(nonText);
  results[`${name}@${vpName}`] = all;
  const fail = all.filter((r) => !r.ariaHidden && Math.min(r.computed, r.pixP02 ?? 99) < (r.large ? 3 : 4.5));
  console.log(`${name}@${vpName}: ${all.length} text runs; below threshold (computed or pixel p02): ${fail.length}`);
  for (const f of fail) console.log(`   ✗ "${f.text}" ${f.sel} computed=${f.computed} pixMin=${f.pixMin} p02=${f.pixP02} large=${f.large} bgImage=${f.bgImage}`);
  const minBy = {};
  for (const r of all) {
    const k = `fg rgba(${r.fg.r},${r.fg.g},${r.fg.b},${Math.round(r.fg.a * r.opacity * 100) / 100}) on rgb(${Math.round(r.bg.r)},${Math.round(r.bg.g)},${Math.round(r.bg.b)})`;
    minBy[k] = Math.min(minBy[k] ?? 99, r.computed);
  }
  results[`pairs:${name}@${vpName}`] = minBy;
  await ctx.close();
}
save("contrast.json", results);
await browser.close();
