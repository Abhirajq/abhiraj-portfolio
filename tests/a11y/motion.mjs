// Motion: prefers-reduced-motion behaviour, infinite animations, view transitions, flash sampling.
// Usage: node tests/a11y/motion.mjs → results/motion.json
import { BASE, VIEWPORTS, launch, save, sleep } from "./lib.mjs";

const browser = await launch();
const out = {};

const infinite = () =>
  document
    .getAnimations()
    .filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity)
    .map((a) => `${a.animationName ?? a.constructor.name} on .${a.effect.target?.className?.toString().split(" ")[0]}`);

async function probe(mode) {
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop, reducedMotion: mode });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await sleep(300);
  const early = await page.evaluate(() => {
    const reveal = [...document.querySelectorAll("[data-reveal]")];
    const hidden = reveal.filter((e) => parseFloat(getComputedStyle(e).opacity) < 0.99 || !e.classList.contains("is-in"));
    const lines = [...document.querySelectorAll(".hero-title .line > span")].map((s) => getComputedStyle(s).transform);
    return {
      revealTotal: reveal.length,
      revealNotVisibleAt300ms: hidden.length,
      heroLineTransforms: [...new Set(lines)],
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    };
  });
  await sleep(2500);
  const snap = () => page.evaluate(() => document.querySelector(".trajectory-canvas").toDataURL().length + ":" + document.querySelector(".trajectory-canvas").toDataURL().slice(-80));
  const c1 = await snap();
  const readout1 = await page.evaluate(() => document.querySelector(".trajectory-panel .data-mono").textContent);
  await sleep(1200);
  const c2 = await snap();
  await sleep(9000); // past the 7 s auto re-run timer
  const c3 = await snap();
  // Long run: automatic re-runs are capped, so the canvas should be still by ~40 s after load.
  let longRun = null;
  if (mode === "no-preference") {
    await sleep(26000);
    const a = await snap();
    const infAt39s = await page.evaluate(infinite);
    await sleep(4000);
    const b = await snap();
    longRun = { canvasStaticAt39to43s: a === b, infiniteAnimationsAt39s: infAt39s };
  }
  // Cursor follower + magnetic CTA.
  await page.mouse.move(200, 200);
  for (let i = 0; i < 10; i++) await page.mouse.move(300 + i * 20, 400 + i * 10, { steps: 2 });
  const cta = page.locator(".hero a.btn-primary");
  const box = await cta.boundingBox();
  await page.mouse.move(box.x + 5, box.y + 5, { steps: 4 });
  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5, { steps: 6 });
  await sleep(300);
  const pointer = await page.evaluate(() => ({
    cursorVisible: document.querySelector(".cursor-ring").dataset.visible,
    cursorOpacity: getComputedStyle(document.querySelector(".cursor-ring")).opacity,
    magneticTransform: document.querySelector(".hero a.btn-primary").parentElement.style.transform || "none",
  }));
  await page.mouse.move(5, 5);
  const inf = await page.evaluate(infinite);
  // Case study: arch packet + view transition.
  await page.evaluate(() => {
    window.__vt = [];
    const orig = document.startViewTransition?.bind(document);
    if (!orig) return;
    document.startViewTransition = (arg) => {
      const t = orig(arg);
      t.ready
        .then(() => {
          const anims = document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith("::view-transition"));
          window.__vt.push(anims.map((a) => `${a.effect.pseudoElement} ${a.effect.getTiming().duration}ms`));
        })
        .catch((e) => window.__vt.push(["skipped: " + e.message]));
      return t;
    };
  });
  await page.locator('li[data-preview-slug="proving-ground"] a.work-row-link').scrollIntoViewIfNeeded();
  await page.locator('li[data-preview-slug="proving-ground"] a.work-row-link').click();
  await page.waitForURL(/\/work\/proving-ground/);
  await sleep(1200);
  const vt = await page.evaluate(() => window.__vt);
  const caseInf = await page.evaluate(infinite);
  const packet = await page.evaluate(() => getComputedStyle(document.querySelector(".arch-packet")).display);
  await ctx.close();
  return {
    ...early,
    canvasStaticAcross3to14s: c1 === c2 && c2 === c3,
    longRun,
    canvasChanged: { "3s→4s": c1 !== c2, "4s→14s": c2 !== c3 },
    readoutAt3s: readout1.trim(),
    ...pointer,
    infiniteAnimationsHome: inf,
    viewTransitionAnimations: vt,
    infiniteAnimationsCase: caseInf,
    archPacketDisplay: packet,
  };
}

out.reduce = await probe("reduce");
out.noPreference = await probe("no-preference");
console.log("REDUCE:", JSON.stringify(out.reduce, null, 1));
console.log("NO-PREFERENCE:", JSON.stringify(out.noPreference, null, 1));

// Flash sampling on the hero canvas (no-preference): 10 Hz for 8 s.
{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await sleep(1600);
  out.flash = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const c = document.querySelector(".trajectory-canvas");
        const ctx = c.getContext("2d");
        const dpr = c.width / c.getBoundingClientRect().width;
        const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        let prev = null;
        const frames = [];
        let n = 0;
        const timer = setInterval(() => {
          const d = ctx.getImageData(0, 0, c.width, c.height).data;
          const lum = new Float32Array(d.length / 4);
          for (let i = 0; i < lum.length; i++) lum[i] = (0.2126 * lin(d[i * 4]) + 0.7152 * lin(d[i * 4 + 1]) + 0.0722 * lin(d[i * 4 + 2])) * (d[i * 4 + 3] / 255);
          if (prev) {
            let changed = 0;
            for (let i = 0; i < lum.length; i++) {
              const a = lum[i], b = prev[i];
              if (Math.abs(a - b) >= 0.1 && Math.min(a, b) < 0.8) changed++;
            }
            frames.push(Math.round(changed / (dpr * dpr))); // CSS px²
          }
          prev = lum;
          if (++n > 80) {
            clearInterval(timer);
            resolve({
              canvasCssArea: Math.round((c.width / dpr) * (c.height / dpr)),
              maxChangedCssPx2PerFrame: Math.max(...frames),
              meanChanged: Math.round(frames.reduce((a, b) => a + b, 0) / frames.length),
              framesOver21824px2: frames.filter((f) => f > 21824).length, // 25% of a 341×256 px field
              samples: frames.length,
            });
          }
        }, 100);
      }),
  );
  console.log("FLASH:", JSON.stringify(out.flash));
  await ctx.close();
}

save("motion.json", out);
await browser.close();
