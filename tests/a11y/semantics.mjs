// Semantics: headings, landmarks, accessible names, live regions, table, alternatives, form wiring.
// Usage: node tests/a11y/semantics.mjs → results/semantics.json (+ results/aria-<page>-<vp>.yml snapshots)
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { PAGES, RESULTS, VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";

const browser = await launch();
const out = {};

function parseSnapshot(yml) {
  const lines = yml.split("\n");
  const headings = [];
  const landmarks = [];
  const controls = [];
  const landmarkRoles = ["banner", "navigation", "main", "contentinfo", "complementary", "region", "form", "search", "dialog"];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)- (\w+)(?: "((?:[^"\\]|\\.)*)")?(.*)$/);
    if (!m) continue;
    const [, indent, role, name = "", rest] = m;
    if (role === "heading") headings.push({ level: Number(rest.match(/\[level=(\d)\]/)?.[1]), name });
    if (landmarkRoles.includes(role)) landmarks.push({ role, name, depth: indent.length / 2 });
    if (["link", "button", "tab", "textbox", "checkbox", "combobox", "switch", "menuitem"].includes(role)) {
      let url;
      for (let j = i + 1; j < Math.min(i + 40, lines.length); j++) {
        const u = lines[j].match(/^\s*- \/url: (.*)$/);
        if (u) {
          url = u[1].trim();
          break;
        }
        if (lines[j].match(/^(\s*)- /)?.[1].length <= indent.length) break;
      }
      controls.push({ role, name, url, flags: rest.trim() || undefined });
    }
  }
  return { headings, landmarks, controls };
}

function analyse(parsed) {
  const issues = [];
  const h1 = parsed.headings.filter((h) => h.level === 1);
  if (h1.length !== 1) issues.push(`expected 1 h1, found ${h1.length}`);
  let prev = 0;
  for (const h of parsed.headings) {
    if (prev && h.level > prev + 1) issues.push(`skipped level: h${prev} → h${h.level} ("${h.name.slice(0, 40)}")`);
    prev = h.level;
  }
  for (const c of parsed.controls) {
    if (!c.name.trim()) issues.push(`${c.role} without accessible name${c.url ? " → " + c.url : ""}`);
    else if (!/[\p{L}\p{N}]/u.test(c.name)) issues.push(`${c.role} name is symbol-only: "${c.name}"`);
  }
  // Same link text, different destination (ambiguous out of context).
  const byName = new Map();
  for (const c of parsed.controls.filter((c) => c.role === "link")) {
    const k = c.name.toLowerCase();
    byName.set(k, [...(byName.get(k) ?? []), c.url]);
  }
  const ambiguous = [...byName].filter(([, urls]) => new Set(urls).size > 1).map(([name, urls]) => ({ name, urls }));
  const duplicates = [...byName].filter(([, urls]) => urls.length > 1).map(([name, urls]) => ({ name, count: urls.length, urls: [...new Set(urls)] }));
  return { issues, ambiguous, duplicates };
}

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  const ctx = await browser.newContext({ ...vp });
  const page = await ctx.newPage();
  for (const p of PAGES) {
    await open(page, p.path);
    const yml = await page.locator("body").ariaSnapshot();
    writeFileSync(join(RESULTS, `aria-${p.name}-${vpName}.yml`), yml);
    const parsed = parseSnapshot(yml);
    const dom = await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      const dupIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      const refsBroken = [];
      for (const attr of ["aria-labelledby", "aria-describedby", "aria-controls"]) {
        for (const el of document.querySelectorAll(`[${attr}]`)) {
          for (const id of el.getAttribute(attr).split(/\s+/)) if (id && !document.getElementById(id)) refsBroken.push(`${attr}=${id}`);
        }
      }
      const live = [...document.querySelectorAll("[aria-live],[role=status],[role=alert],[role=log]")].map((e) => ({
        el: e.tagName + "." + (e.className?.toString().split(" ")[0] || ""),
        live: e.getAttribute("aria-live"),
        role: e.getAttribute("role"),
        text: e.textContent.trim().slice(0, 80),
      }));
      const imgs = [...document.querySelectorAll("img,svg,canvas,[role=img]")].map((e) => ({
        tag: e.tagName,
        role: e.getAttribute("role"),
        alt: e.getAttribute("alt") ?? e.getAttribute("aria-label"),
        hidden: !!e.closest("[aria-hidden=true]"),
      }));
      const wordmark = document.querySelector(".footer-wordmark");
      const cursor = document.querySelector(".cursor-ring");
      return {
        lang: document.documentElement.lang,
        title: document.title,
        dupIds,
        refsBroken,
        live,
        imgs,
        wordmarkHidden: wordmark?.getAttribute("aria-hidden"),
        cursorHidden: cursor?.getAttribute("aria-hidden"),
        mainCount: document.querySelectorAll("main").length,
      };
    });
    out[`${p.name}@${vpName}`] = { ...parsed, ...analyse(parsed), dom };
    const a = out[`${p.name}@${vpName}`];
    console.log(
      `${(p.name + "@" + vpName).padEnd(16)} h=${parsed.headings.length} h1=${parsed.headings.filter((h) => h.level === 1).length} landmarks=${parsed.landmarks.length} controls=${parsed.controls.length} issues=${a.issues.length} ambiguousLinks=${a.ambiguous.length} dupIds=${dom.dupIds.length} brokenRefs=${dom.refsBroken.length} live=${dom.live.length}`,
    );
    for (const i of a.issues) console.log("    ! " + i);
    for (const i of a.ambiguous) console.log(`    ambiguous "${i.name}" → ${i.urls.join(", ")}`);
  }
  await ctx.close();
}

// Live-region chatter: count mutations over 30 s idle on home (auto re-runs of the simulation), then while arrowing the matrix.
{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await open(page, "/", { reveal: false });
  await page.evaluate(() => {
    window.__live = [];
    for (const el of document.querySelectorAll("[aria-live],[role=status],[role=alert]")) {
      if (el.getAttribute("aria-live") === "off") continue;
      new MutationObserver(() => window.__live.push({ t: Math.round(performance.now()), el: el.className.split(" ")[0], text: el.textContent.trim().slice(0, 90) })).observe(el, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }
    // Also watch the visible (non-live) readout to prove it updates.
    const readout = document.querySelector(".trajectory-panel .data-mono");
    window.__readout = [];
    new MutationObserver(() => window.__readout.push(readout.textContent.trim().slice(0, 60))).observe(readout, { childList: true, subtree: true, characterData: true });
  });
  await sleep(30000);
  const idle = await page.evaluate(() => ({ live: window.__live.slice(), readoutChanges: window.__readout.length, lastReadout: window.__readout.at(-1) }));
  await page.getByRole("button", { name: /re-run simulation/i }).click();
  await sleep(6000);
  const afterRerun = await page.evaluate(() => window.__live.slice());
  const first = page.locator(".matrix-skill").first();
  await first.scrollIntoViewIfNeeded();
  await first.focus();
  await page.evaluate(() => (window.__live = []));
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("ArrowDown");
    await sleep(150);
  }
  await sleep(500);
  const matrix = await page.evaluate(() => window.__live.slice());
  await page.keyboard.press("Enter");
  await sleep(500);
  const matrixEnter = await page.evaluate((n) => window.__live.slice(n), matrix.length);
  out.liveRegions = { idle30s: idle, afterUserRerun: afterRerun, matrixArrowDown5: matrix, matrixThenEnter: matrixEnter };
  console.log("\nLive regions: idle 30s →", idle.live.length, "announcements; visible readout changed", idle.readoutChanges, "times");
  console.log("After user re-run →", afterRerun.map((x) => x.text));
  console.log("ArrowDown ×5 in matrix →", matrix.length, "announcements:", matrix.map((x) => x.text.slice(0, 40)));
  console.log("Then Enter →", matrixEnter.length, "announcements:", matrixEnter.map((x) => x.text.slice(0, 60)));

  // Table semantics from the accessibility tree (Chrome's computed roles).
  const cdp = await ctx.newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const roleCount = {};
  let tableName = null;
  let canvas = null;
  const leaked = [];
  for (const n of nodes) {
    if (n.ignored) continue;
    const role = n.role?.value;
    if (["table", "row", "columnheader", "rowheader", "cell", "rowgroup"].includes(role)) roleCount[role] = (roleCount[role] ?? 0) + 1;
    if (role === "table") tableName = n.name?.value;
    if (role === "image" || role === "img") canvas = canvas ?? n.name?.value;
    if (role === "StaticText" && /^ABHIRAJ GOVIND$|^Abhiraj Govind$/.test(n.name?.value ?? "")) leaked.push(n.name.value);
  }
  out.table = { roleCount, tableName, canvasName: canvas, nameStaticTexts: leaked.length };
  console.log("Table AX roles:", JSON.stringify(roleCount), "| caption/name:", tableName?.slice(0, 60));
  console.log("Canvas name:", canvas?.slice(0, 80));
  await ctx.close();
}

save("semantics.json", out);
await browser.close();
