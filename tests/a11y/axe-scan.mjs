// axe-core scan: every page at desktop + mobile, plus interaction states.
// Usage: node tests/a11y/axe-scan.mjs   → writes tests/a11y/results/axe.json
import AxeBuilder from "@axe-core/playwright";
import { AXE_TAGS, PAGES, VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";

const browser = await launch();
const runs = [];

async function scan(page, label, extra = {}) {
  const r = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const entry = {
    label,
    ...extra,
    violations: r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      tags: v.tags.filter((t) => t.startsWith("wcag") || t === "best-practice"),
      nodes: v.nodes.map((n) => ({ target: n.target.join(" "), summary: n.failureSummary, html: n.html.slice(0, 200) })),
    })),
    incomplete: r.incomplete.map((v) => ({
      id: v.id,
      nodes: v.nodes.length,
      sample: v.nodes.slice(0, 6).map((n) => ({ target: n.target.join(" "), why: (n.any[0]?.message ?? "").slice(0, 160) })),
    })),
    passes: r.passes.length,
  };
  runs.push(entry);
  const vCount = entry.violations.reduce((a, v) => a + v.nodes.length, 0);
  console.log(`${label.padEnd(48)} rules=${entry.violations.length} nodes=${vCount} incomplete=${entry.incomplete.map((i) => `${i.id}:${i.nodes}`).join(",")}`);
  for (const v of entry.violations) console.log(`   - ${v.id} [${v.impact}] ${v.nodes.map((n) => n.target).join(" | ")}`);
  return entry;
}

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  const ctx = await browser.newContext({ ...vp });
  const page = await ctx.newPage();

  // 1. Every page, static state (after all reveals).
  for (const p of PAGES) {
    const { status, unrevealed } = await open(page, p.path);
    await scan(page, `${p.name} @${vpName}`, { status, unrevealed });
  }

  // 2. Interaction states on home.
  await open(page, "/");
  if (vpName === "mobile") {
    await page.getByRole("button", { name: "Menu" }).click();
    await sleep(900);
    await scan(page, `home @mobile · menu open`);
    await page.keyboard.press("Escape");
    await sleep(400);
  }

  // Earlier-work accordion expanded.
  const acc = page.locator(".earlier-button").first();
  await acc.scrollIntoViewIfNeeded();
  await acc.click();
  await sleep(1000);
  await scan(page, `home @${vpName} · accordion expanded`, {
    expanded: await acc.getAttribute("aria-expanded"),
  });

  // Skill selected in the matrix (table is desktop-only; ≥1024px).
  if (vpName === "desktop") {
    const skill = page.locator(".matrix-skill").nth(4);
    await skill.scrollIntoViewIfNeeded();
    await skill.click();
    await sleep(600);
    await scan(page, `home @desktop · skill selected`, { pressed: await skill.getAttribute("aria-pressed") });
  }

  // Simulation paused (new Pause toggle).
  const pause = page.getByRole("button", { name: /^pause$/i });
  if (await pause.count()) {
    await pause.scrollIntoViewIfNeeded();
    await pause.click();
    await sleep(400);
    await scan(page, `home @${vpName} · simulation paused`, { pressed: await pause.getAttribute("aria-pressed") });
    await pause.click();
  }

  // Contact form with validation errors (submit empty).
  const submit = page.getByRole("button", { name: /send message/i });
  await submit.scrollIntoViewIfNeeded();
  await submit.click();
  await sleep(600);
  await scan(page, `home @${vpName} · form errors`, {
    invalid: await page.locator("[aria-invalid=true]").count(),
  });

  // Architecture tab changed on a case study.
  await open(page, "/work/proving-ground");
  const tab = page.getByRole("tab").nth(2);
  await tab.scrollIntoViewIfNeeded();
  await tab.click();
  await sleep(700);
  await scan(page, `proving-ground @${vpName} · arch tab 3 selected`, { selected: await tab.getAttribute("aria-selected") });

  await ctx.close();
}

// 3. Reduced-motion pass (content must be visible without scrolling reveals).
const rctx = await browser.newContext({ ...VIEWPORTS.desktop, reducedMotion: "reduce" });
const rpage = await rctx.newPage();
for (const p of PAGES.slice(0, 2)) {
  await open(rpage, p.path, { reveal: false });
  await scan(rpage, `${p.name} @desktop · reduced motion, no scroll`);
}
await rctx.close();

await browser.close();
save("axe.json", runs);
const total = runs.reduce((a, r) => a + r.violations.reduce((b, v) => b + v.nodes.length, 0), 0);
console.log(`\nTOTAL violation nodes across ${runs.length} scans: ${total}`);
