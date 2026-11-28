// Client-side navigation: Next 16 keeps previously visited routes mounted but hidden (<Activity>).
// After each navigation, check duplicate IDs (all vs. rendered), ID references that resolve into a hidden
// route, visible landmark/h1 counts, focus placement, document title, and run axe.
// Usage: node tests/a11y/client-nav.mjs → results/client-nav.json
import AxeBuilder from "@axe-core/playwright";
import { AXE_TAGS, VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";

const browser = await launch();
const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
const page = await ctx.newPage();
const steps = [];

function inspect() {
  const rendered = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const all = [...document.querySelectorAll("[id]")];
  const count = new Map();
  for (const el of all) count.set(el.id, [...(count.get(el.id) ?? []), el]);
  const dupAll = [...count].filter(([, els]) => els.length > 1);
  const dupRendered = dupAll.filter(([, els]) => els.filter(rendered).length > 1).map(([id]) => id);
  // A rendered element whose IDREF resolves (getElementById = first in DOM order) to a non-rendered element.
  const misresolved = [];
  for (const attr of ["aria-labelledby", "aria-describedby", "aria-controls", "for"]) {
    for (const el of document.querySelectorAll(`[${attr}]`)) {
      if (!rendered(el)) continue;
      for (const id of el.getAttribute(attr).split(/\s+/)) {
        const target = id && document.getElementById(id);
        if (target && !rendered(target) && count.get(id).some(rendered)) misresolved.push(`${el.tagName.toLowerCase()}[${attr}=${id}]`);
      }
    }
  }
  const hiddenRoots = [...document.querySelectorAll("main > *")].filter((el) => !rendered(el)).map((el) => `${el.tagName.toLowerCase()}.${el.className.toString().split(" ")[0]} display=${getComputedStyle(el).display}`);
  const visible = (sel) => [...document.querySelectorAll(sel)].filter(rendered).length;
  const hiddenFocusable = [...document.querySelectorAll("main a[href], main button, main [tabindex='0']")].filter((el) => !rendered(el)).length;
  const a = document.activeElement;
  return {
    url: location.pathname + location.hash,
    title: document.title,
    ids: all.length,
    dupIdsInDom: dupAll.map(([id, els]) => `${id}×${els.length}`),
    dupIdsRendered: dupRendered,
    idrefsResolvingIntoHiddenRoute: misresolved,
    hiddenRouteRoots: hiddenRoots,
    hiddenFocusablesInMain: hiddenFocusable,
    visibleH1: visible("h1"),
    visibleMain: visible("main"),
    visibleNav: [...document.querySelectorAll("nav")].filter(rendered).map((n) => n.getAttribute("aria-label")),
    routeAnnouncer: (() => {
      const r = document.querySelector("next-route-announcer");
      const live = r?.shadowRoot?.querySelector("[aria-live]") ?? r?.querySelector?.("[aria-live]");
      return r ? `present, aria-live=${live?.getAttribute("aria-live")}, text="${(live?.textContent ?? "").trim()}"` : "absent";
    })(),
    caseArticlesInDomOrder: [...document.querySelectorAll("article.case")].map((el) => (rendered(el) ? "VISIBLE:" : "hidden:") + el.querySelector("h1")?.textContent),
    focus: a === document.body ? "BODY" : `${a.tagName.toLowerCase()}#${a.id} "${(a.textContent || "").trim().slice(0, 30)}"`,
  };
}

async function step(label) {
  await sleep(1800);
  const s = inspect && (await page.evaluate(inspect));
  const ax = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  s.label = label;
  s.axe = ax.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ").slice(0, 160)}`);
  // Is anything in a hidden route reachable with Tab? Walk 80 stops.
  await page.evaluate(() => document.activeElement?.blur());
  let hiddenStops = 0;
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const hidden = await page.evaluate(() => {
      const a = document.activeElement;
      return !!a && a !== document.body && !(a.offsetWidth || a.offsetHeight || a.getClientRects().length);
    });
    if (hidden) hiddenStops++;
  }
  s.tabStopsIntoHiddenRoute = hiddenStops;
  steps.push(s);
  console.log(`\n[${label}] ${s.url} — title "${s.title}"`);
  console.log(`  dup IDs in DOM: ${s.dupIdsInDom.length} ${s.dupIdsInDom.slice(0, 12).join(", ")}`);
  console.log(`  dup IDs both rendered: ${s.dupIdsRendered.length} | IDREFs resolving into hidden route: ${s.idrefsResolvingIntoHiddenRoute.length} ${s.idrefsResolvingIntoHiddenRoute.slice(0, 6).join(", ")}`);
  console.log(`  hidden route roots: ${s.hiddenRouteRoots.join(", ") || "none"} | hidden focusables: ${s.hiddenFocusablesInMain} | Tab stops into hidden: ${hiddenStops}`);
  console.log(`  visible h1=${s.visibleH1} main=${s.visibleMain} nav=${JSON.stringify(s.visibleNav)} | focus after nav: ${s.focus}`);
  console.log(`  route announcer: ${s.routeAnnouncer} | case articles: ${s.caseArticlesInDomOrder.join(", ")}`);
  console.log(`  axe: ${s.axe.length ? s.axe.join(" || ") : "0 violations"}`);
}

await open(page, "/", { reveal: false });
await step("initial /");
await page.locator('li[data-preview-slug="proving-ground"] a.work-row-link').click();
await page.waitForURL(/\/work\/proving-ground$/);
await step("click Proving Ground row → /work/proving-ground");
await page.locator("a.next-case-link:visible").click();
await page.waitForURL(/\/work\/task-triad$/);
await step("Next case → /work/task-triad");
await page.locator("a.next-case-link:visible").click();
await page.waitForURL(/\/work\/agent-eval-harness$/);
await step("Next case → /work/agent-eval-harness");
await page.locator('nav[aria-label="Primary"] a:visible', { hasText: "Work" }).click();
await page.waitForURL(/\/#work$/);
await step("Primary 'Work' → /#work");
await page.goBack();
await page.waitForURL(/\/work\/agent-eval-harness$/);
await step("browser Back → /work/agent-eval-harness");

// Revisit an earlier case study after a later one: its hidden article may now sit after the other in the DOM.
await open(page, "/work/proving-ground", { reveal: false });
await step("fresh load /work/proving-ground");
await page.locator("a.next-case-link:visible").click();
await page.waitForURL(/\/work\/task-triad$/);
await step("Next case → /work/task-triad");
await page.goBack();
await page.waitForURL(/\/work\/proving-ground$/);
await step("browser Back → /work/proving-ground");
// Client-side forward to Proving Ground from Task Triad's page via the home row (Proving Ground article already exists hidden).
await page.locator('nav[aria-label="Primary"] a:visible', { hasText: "Work" }).click();
await page.waitForURL(/\/#work$/);
await page.locator('li[data-preview-slug="task-triad"] a.work-row-link').click();
await page.waitForURL(/\/work\/task-triad$/);
await step("home → Task Triad row (Task Triad re-shown from hidden)");

save("client-nav.json", steps);
await browser.close();
