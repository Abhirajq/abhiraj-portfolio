// Keyboard-only walkthrough. Usage: node tests/a11y/keyboard.mjs → results/keyboard.json
import { VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";

const browser = await launch();
const out = {};

/** Wait until window.scrollY has been stable for ~3 frames (smooth scrolling is on by default). */
async function settleScroll(page, min = 120) {
  await sleep(min);
  await page.evaluate(
    () =>
      new Promise((res) => {
        let last = -1, same = 0, n = 0;
        const t = () => {
          const y = scrollY;
          same = y === last ? same + 1 : 0;
          last = y;
          if (same >= 4 || ++n > 120) res();
          else requestAnimationFrame(t);
        };
        requestAnimationFrame(t);
      }),
  );
}

/** Runs in the page: describes document.activeElement for the report. */
function describeActive() {
  const el = document.activeElement;
  if (!el || el === document.body) return { tag: "BODY", text: "" };
  const cs = getComputedStyle(el);
  // Some components draw the ring on a pseudo-element (e.g. stretched-link rows use ::after).
  const pseudo = ["::after", "::before"]
    .map((p) => getComputedStyle(el, p))
    .find((p) => p.content !== "none" && p.outlineStyle !== "none" && parseFloat(p.outlineWidth) > 0);
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const text = (el.getAttribute("aria-label") || el.innerText || el.value || "").replace(/\s+/g, " ").trim().slice(0, 70);
  // Effective opacity / visibility through the ancestor chain.
  let opacity = 1;
  let hiddenBy = null;
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    const s = getComputedStyle(n);
    opacity *= parseFloat(s.opacity);
    if (s.visibility === "hidden" || s.display === "none") hiddenBy = hiddenBy ?? n.className?.toString().slice(0, 40);
    if (n.inert) hiddenBy = hiddenBy ?? "inert:" + n.id;
  }
  const inView = r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw && r.width > 0 && r.height > 0;
  // Obscured: is the element (or a descendant) what's painted at its visible centre?
  let obscuredBy = null;
  if (inView) {
    const cx = Math.min(Math.max(r.left + r.width / 2, 1), vw - 1);
    const cy = Math.min(Math.max(r.top + Math.min(r.height / 2, 12), 1), vh - 1);
    const top = document.elementFromPoint(cx, cy);
    if (top && top !== el && !el.contains(top) && !top.contains(el)) {
      obscuredBy = (top.closest("header,dialog,footer,section,nav")?.tagName ?? top.tagName) + "." + (top.className?.toString().split(" ")[0] ?? "");
    }
  }
  // Outline clipped by an overflow ancestor?
  const ow = parseFloat(cs.outlineWidth) || 0;
  const oo = parseFloat(cs.outlineOffset) || 0;
  const grow = cs.outlineStyle !== "none" ? ow + oo : 0;
  const ring = { l: r.left - grow, t: r.top - grow, r: r.right + grow, b: r.bottom + grow };
  let clippedBy = null;
  for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (/(hidden|clip|auto|scroll)/.test(s.overflowX + s.overflowY)) {
      const pr = n.getBoundingClientRect();
      if (ring.l < pr.left - 0.5 || ring.t < pr.top - 0.5 || ring.r > pr.right + 0.5 || ring.b > pr.bottom + 0.5) {
        clippedBy = n.className?.toString().split(" ")[0] || n.tagName;
        break;
      }
    }
  }
  const header = document.querySelector(".site-header");
  return {
    tag: el.tagName,
    id: el.id || undefined,
    role: el.getAttribute("role") || undefined,
    cls: el.className?.toString().split(" ").slice(0, 2).join(".") || undefined,
    href: el.getAttribute("href") || undefined,
    text,
    rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    inView,
    opacity: Math.round(opacity * 100) / 100,
    hiddenBy,
    obscuredBy,
    clippedBy,
    focusVisible: el.matches(":focus-visible"),
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`,
    boxShadow: cs.boxShadow === "none" ? undefined : cs.boxShadow.slice(0, 60),
    pseudoOutline: pseudo ? `${pseudo.outlineStyle} ${pseudo.outlineWidth} ${pseudo.outlineColor} off ${pseudo.outlineOffset}` : undefined,
    inHeader: !!el.closest(".site-header"),
    headerHidden: header?.dataset.hidden === "true",
    headerTransform: header ? getComputedStyle(header).transform : undefined,
    inDialog: !!el.closest("dialog"),
    scrollY: Math.round(scrollY),
  };
}

const flag = (s) => {
  const issues = [];
  if (s.tag === "BODY") return issues;
  if (!s.inView) issues.push("offscreen");
  if (s.opacity < 0.1) issues.push(`opacity ${s.opacity}`);
  if (s.hiddenBy) issues.push(`hidden(${s.hiddenBy})`);
  if (s.obscuredBy) issues.push(`obscured by ${s.obscuredBy}`);
  if (s.clippedBy) issues.push(`ring clipped by .${s.clippedBy}`);
  if (s.inHeader && s.headerHidden) issues.push("inside hidden header");
  const noOutline = s.outline.startsWith("none") || s.outline.includes(" 0px ");
  if (noOutline && !s.boxShadow && !s.pseudoOutline && s.tag !== "MAIN") issues.push("no outline/box-shadow");
  return issues;
};

async function walk(page, label, max = 260) {
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await sleep(300);
  const steps = [];
  let firstKey = null;
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    await settleScroll(page);
    const s = await page.evaluate(describeActive);
    const key = `${s.tag}|${s.id}|${s.text}|${s.href}`;
    if (i === 0) firstKey = key;
    else if (key === firstKey) {
      steps.push({ ...s, note: "cycled back to first stop" });
      break;
    }
    s.issues = flag(s);
    steps.push(s);
  }
  const problems = steps.filter((s) => s.issues?.length);
  console.log(`\n${label}: ${steps.length} tab stops, ${problems.length} with issues`);
  for (const p of problems) console.log(`  #${steps.indexOf(p) + 1} ${p.tag} "${p.text}" → ${p.issues.join("; ")}`);
  return steps;
}

// ───────── 1. Full tab order, home + case study, desktop ─────────
{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await open(page, "/");
  out.tabOrderHomeDesktop = await walk(page, "home desktop");
  await open(page, "/work/proving-ground");
  out.tabOrderCaseDesktop = await walk(page, "proving-ground desktop");
  await ctx.close();
}
{
  const ctx = await browser.newContext({ ...VIEWPORTS.mobile, hasTouch: false, isMobile: false });
  const page = await ctx.newPage();
  await open(page, "/");
  out.tabOrderHomeMobile = await walk(page, "home mobile (390px)");
  await ctx.close();
}

// ───────── 2. Targeted checks ─────────
const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + JSON.stringify(detail).slice(0, 240) : ""}`);
};

{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await open(page, "/", { reveal: false });

  // Skip link
  await page.keyboard.press("Tab");
  await sleep(400);
  let s = await page.evaluate(describeActive);
  check("Skip link is first tab stop and visible when focused", /skip to content/i.test(s.text) && s.inView && s.rect[1] >= 0, s);
  await page.keyboard.press("Enter");
  await sleep(500);
  s = await page.evaluate(describeActive);
  check("Skip link moves focus to <main>", s.tag === "MAIN" && s.id === "main", { tag: s.tag, id: s.id, hash: await page.evaluate(() => location.hash) });
  await page.keyboard.press("Tab");
  await sleep(200);
  s = await page.evaluate(describeActive);
  check("Next Tab after skip lands inside main (not header)", !s.inHeader, s.text);

  // Desktop nav link via keyboard: where does focus go next?
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.locator('nav[aria-label="Primary"] a', { hasText: "Work" }).focus();
  await page.keyboard.press("Enter");
  await sleep(1500);
  const afterNav = await page.evaluate(() => ({
    y: Math.round(scrollY),
    workTop: Math.round(document.getElementById("work").getBoundingClientRect().top + scrollY),
    active: document.activeElement?.textContent?.trim().slice(0, 40),
    activeTag: document.activeElement?.tagName + "#" + document.activeElement?.id,
    activeOutline: getComputedStyle(document.activeElement).outlineStyle + " " + getComputedStyle(document.activeElement).outlineWidth,
    activeTop: Math.round(document.activeElement.getBoundingClientRect().top),
  }));
  await page.keyboard.press("Tab");
  await sleep(500);
  s = await page.evaluate(describeActive);
  const inWork = await page.evaluate(() => !!document.activeElement?.closest("#work"));
  check("Primary nav 'Work' (Enter) → next Tab continues inside #work", inWork, { afterNav, next: s.text, scrollY: s.scrollY });

  // Earlier-work accordion: collapsed content not focusable; Enter/Space toggles; content reachable after open.
  const btn = page.locator(".earlier-button").first();
  await btn.focus();
  const panelFocusablesCollapsed = await page.evaluate(() => {
    const p = document.querySelector(".earlier-panel");
    return { inert: p.inert, focusable: p.querySelectorAll("a,button,[tabindex]").length };
  });
  await page.keyboard.press("Enter");
  await sleep(900);
  const expandedEnter = await btn.getAttribute("aria-expanded");
  await page.keyboard.press("Tab");
  await sleep(200);
  s = await page.evaluate(describeActive);
  const intoPanel = await page.evaluate(() => !!document.activeElement?.closest(".earlier-panel"));
  check("Accordion: Enter expands and next Tab enters the panel", expandedEnter === "true" && intoPanel, { expandedEnter, next: s.text, issues: flag(s), panelFocusablesCollapsed });
  await btn.focus();
  await page.keyboard.press("Space");
  await sleep(900);
  check("Accordion: Space collapses; panel inert again", (await btn.getAttribute("aria-expanded")) === "false" && (await page.evaluate(() => document.querySelector(".earlier-panel").inert)));

  // Skill matrix
  const first = page.locator(".matrix-skill").first();
  await first.scrollIntoViewIfNeeded();
  const tabbable = await page.locator(".matrix-skill[tabindex='0']").count();
  await first.focus();
  const liveBefore = await page.evaluate(() => document.querySelector(".matrix-panel [aria-live]").textContent);
  await page.keyboard.press("ArrowDown");
  await sleep(250);
  const m1 = await page.evaluate(() => ({
    focused: document.activeElement.textContent,
    pressed: document.activeElement.getAttribute("aria-pressed"),
    live: document.querySelector(".matrix-panel [aria-live]").textContent,
  }));
  await page.keyboard.press("Enter");
  await sleep(250);
  const liveAfterEnter = await page.evaluate(() => document.querySelector(".matrix-panel [aria-live]").textContent);
  await page.keyboard.press("End");
  await sleep(200);
  const mEnd = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press("Home");
  await sleep(200);
  const mHome = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press("Space");
  await sleep(200);
  const pressedAfterSpace = await page.evaluate(() => document.activeElement.getAttribute("aria-pressed"));
  await page.keyboard.press("Tab");
  await sleep(200);
  const afterTable = await page.evaluate(describeActive);
  check("Skill matrix: one tab stop; ↓ moves + selects; Home/End; Tab exits to evidence panel", tabbable === 1 && m1.pressed === "true" && afterTable.cls?.includes("matrix-evidence"), {
    tabbable, m1, mEnd, mHome, pressedAfterSpace, afterTable: afterTable.text,
  });
  check("Skill matrix live region: silent on arrow keys, announces on Enter", m1.live === liveBefore && liveAfterEnter.length > 0 && liveAfterEnter !== liveBefore, {
    liveBefore, liveAfterArrow: m1.live, liveAfterEnter,
  });

  // Simulation Pause toggle (keyboard).
  const pause = page.getByRole("button", { name: /^pause$/i });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await sleep(300);
  const pauseCount = await pause.count();
  let pauseState = { pauseCount };
  if (pauseCount) {
    await page.getByRole("button", { name: /re-run simulation/i }).focus();
    await page.keyboard.press("Enter"); // start a run so there is motion to pause
    await sleep(600);
    await pause.focus();
    await page.keyboard.press("Space");
    await sleep(300);
    const snap = () => page.evaluate(() => document.querySelector(".trajectory-canvas").toDataURL().slice(-120));
    const a = await snap();
    await sleep(1200);
    const b = await snap();
    pauseState = {
      pauseCount,
      pressed: await pause.getAttribute("aria-pressed"),
      name: await pause.evaluate((el) => el.textContent.trim()),
      canvasFrozen: a === b,
      ring: await pause.evaluate((el) => getComputedStyle(el).outlineStyle + " " + getComputedStyle(el).outlineColor),
    };
    await page.keyboard.press("Space");
    await sleep(200);
    pauseState.pressedAfterSecondPress = await pause.getAttribute("aria-pressed");
  }
  check("Pause toggle: Space sets aria-pressed=true and freezes the canvas; Space again resumes", pauseState.pressed === "true" && pauseState.canvasFrozen && pauseState.pressedAfterSecondPress === "false", pauseState);

  // Honeypot reachable?
  const hp = await page.evaluate(() => {
    const i = document.querySelector('.contact-hp input');
    return { tabIndex: i.tabIndex, ariaHiddenAncestor: !!i.closest("[aria-hidden=true]"), rect: i.getBoundingClientRect().left };
  });
  check("Honeypot not in tab order (tabindex -1, aria-hidden container, off-screen)", hp.tabIndex === -1 && hp.ariaHiddenAncestor, hp);

  // Contact form errors via keyboard
  const submit = page.getByRole("button", { name: /send message/i });
  await submit.focus();
  await page.keyboard.press("Enter");
  await sleep(500);
  const formState = await page.evaluate(() => {
    const a = document.activeElement;
    const ids = (a.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
    return {
      focused: a.name,
      invalid: a.getAttribute("aria-invalid"),
      describedby: ids.map((id) => document.getElementById(id)?.textContent.trim()),
      allInvalid: [...document.querySelectorAll("[aria-invalid=true]")].map((e) => e.name),
    };
  });
  check("Form: empty submit focuses first invalid field with aria-invalid + described error", formState.focused === "name" && formState.invalid === "true" && formState.describedby[0]?.length > 0, formState);
  const requiredNote = await page.evaluate(() => {
    const n = [...document.querySelectorAll(".contact-form p, .contact-form + p, #contact p")].find((p) => /all fields are required/i.test(p.textContent));
    return n ? { text: n.textContent.trim(), id: n.id, referencedByForm: !!document.querySelector(`[aria-describedby~="${n.id}"]`) } : null;
  });
  check("Form: visible 'All fields are required.' note present", !!requiredNote, requiredNote);

  // New footer "Footer" nav: in-page link on the home page — does focus follow?
  const footerAbout = page.locator('footer nav[aria-label="Footer"] a', { hasText: /^About$/ });
  await footerAbout.focus();
  await page.keyboard.press("Enter");
  await sleep(1500);
  const afterFooter = await page.evaluate(() => ({
    active: document.activeElement?.tagName + " " + document.activeElement?.textContent?.trim().slice(0, 30),
    inAbout: !!document.activeElement?.closest("#about"),
    y: Math.round(scrollY),
  }));
  await page.keyboard.press("Tab");
  await sleep(700);
  const nextAfterFooter = await page.evaluate(() => ({
    active: document.activeElement?.textContent?.trim().slice(0, 30),
    inAbout: !!document.activeElement?.closest("#about"),
    inFooter: !!document.activeElement?.closest("footer"),
    y: Math.round(scrollY),
  }));
  check("Footer nav 'About' (Enter) → focus moves to #about / next Tab continues after it", afterFooter.inAbout || (!nextAfterFooter.inFooter && nextAfterFooter.y < 4000), { afterFooter, nextAfterFooter });

  // Hidden header while scrolled: scroll down, then Tab-wrap / Shift+Tab into header.
  await page.evaluate(() => window.scrollTo({ top: 3000, behavior: "instant" }));
  await sleep(200);
  await page.mouse.wheel(0, 600);
  await sleep(900);
  const hiddenState = await page.evaluate(() => document.querySelector(".site-header").dataset.hidden);
  await page.evaluate(() => document.querySelector('a[href="#main"]').focus());
  await page.keyboard.press("Tab");
  await sleep(800); // header transform transition
  s = await page.evaluate(describeActive);
  check("Header link focused while header is hidden (scrolled) becomes visible", s.inView && s.rect[1] >= 0 && !(s.inHeader && s.headerHidden), { hiddenState, focused: s.text, headerHidden: s.headerHidden, rect: s.rect });
  await ctx.close();
}

// Case study → header "Work": lands on home with focus on the Work section.
{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await open(page, "/work/proving-ground", { reveal: false });
  await page.locator('nav[aria-label="Primary"] a', { hasText: "Work" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/#work$/);
  await sleep(1500);
  const landed = await page.evaluate(() => ({
    url: location.pathname + location.hash,
    active: document.activeElement?.tagName + "#" + document.activeElement?.id,
    inWork: !!document.activeElement?.closest("#work"),
    workInView: (() => {
      const r = document.getElementById("work").getBoundingClientRect();
      return r.top < innerHeight && r.bottom > 0;
    })(),
  }));
  await page.keyboard.press("Tab");
  await sleep(600);
  landed.nextTab = await page.evaluate(() => (document.activeElement?.closest("#work") ? "inside #work: " : "OUTSIDE: ") + document.activeElement?.textContent?.trim().slice(0, 30));
  check("Case study → Primary 'Work' → home with focus in #work; next Tab continues there", landed.inWork && landed.workInView && landed.nextTab.startsWith("inside"), landed);
  await ctx.close();
}

// Tabs (APG) on case study
{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await open(page, "/work/proving-ground");
  const tabs = page.getByRole("tab");
  const n = await tabs.count();
  const tabbable = await page.locator("[role=tab][tabindex='0']").count();
  await tabs.first().focus();
  const seq = [];
  for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft", "End", "Home", "ArrowLeft"]) {
    await page.keyboard.press(key);
    await sleep(200);
    seq.push(
      await page.evaluate((k) => {
        const a = document.activeElement;
        const panel = document.getElementById(a.getAttribute("aria-controls"));
        return {
          key: k,
          focused: a.querySelector(".arch-label")?.textContent,
          selected: a.getAttribute("aria-selected"),
          panelLabelledBy: panel?.getAttribute("aria-labelledby") === a.id,
          orientation: a.parentElement.getAttribute("aria-orientation"),
        };
      }, key),
    );
  }
  await page.keyboard.press("Tab");
  await sleep(200);
  const afterTab = await page.evaluate(() => document.activeElement.getAttribute("role"));
  const allSelectedFocused = seq.every((x) => x.selected === "true" && x.panelLabelledBy);
  check("Tabs: single tab stop, arrows/Home/End move focus + select (automatic activation), wrap, Tab → tabpanel", tabbable === 1 && allSelectedFocused && afterTab === "tabpanel", { n, tabbable, seq, afterTab });
  await ctx.close();
}

// Dialog (mobile menu)
{
  const ctx = await browser.newContext({ ...VIEWPORTS.mobile, hasTouch: false, isMobile: false });
  const page = await ctx.newPage();
  await open(page, "/");
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await sleep(700);
  let s = await page.evaluate(describeActive);
  const openState = await page.evaluate(() => document.getElementById("site-menu").open);
  check("Menu dialog opens on Enter and focuses Close", openState && s.inDialog && /close/i.test(s.text), { openState, focused: s.text });
  const inside = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    await sleep(120);
    const d = await page.evaluate(describeActive);
    inside.push(`${d.inDialog ? "in" : "OUT"}:${d.tag}:${d.text.slice(0, 20)}`);
  }
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Shift+Tab");
    await settleScroll(page);
    const d = await page.evaluate(describeActive);
    inside.push(`S-${d.inDialog ? "in" : "OUT"}:${d.tag}:${d.text.slice(0, 20)}`);
  }
  check("Menu dialog keeps focus inside (Tab ×12, Shift+Tab ×4)", inside.every((x) => /^(S-)?in:|BODY/.test(x)), inside);
  await page.keyboard.press("Escape");
  await sleep(500);
  s = await page.evaluate(describeActive);
  check("Escape closes dialog and restores focus to Menu button", /^menu$/i.test(s.text) && !(await page.evaluate(() => document.getElementById("site-menu").open)), { focused: s.text });

  // Choosing a destination from the menu: where does focus land?
  await menu.focus();
  await page.keyboard.press("Enter");
  await sleep(700);
  await page.locator("#site-menu a", { hasText: "Skills" }).focus();
  await page.keyboard.press("Enter");
  await sleep(1500);
  const after = await page.evaluate(() => ({
    focused: document.activeElement?.textContent?.trim(),
    focusInSkills: !!document.activeElement?.closest("#skills"),
    headerHidden: document.querySelector(".site-header").dataset.hidden,
    focusedRectTop: Math.round(document.activeElement.getBoundingClientRect().top),
    y: Math.round(scrollY),
    skillsTop: Math.round(document.getElementById("skills").getBoundingClientRect().top + scrollY),
  }));
  await page.keyboard.press("Tab");
  await sleep(600);
  const nextAfter = await page.evaluate(() => {
    const a = document.activeElement;
    const skills = document.getElementById("skills");
    return {
      focused: a?.textContent?.trim().slice(0, 40),
      inSkills: !!a?.closest("#skills"),
      // On mobile #skills has no focusable content, so the right answer is the first focusable after it.
      afterSkillsInDomOrder: !!(skills.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING),
      y: Math.round(scrollY),
    };
  });
  check("Menu link 'Skills' → focus moves to #skills; next Tab continues from there (not back to the header/hero)", after.focusInSkills && (nextAfter.inSkills || nextAfter.afterSkillsInDomOrder), { after, nextAfter });
  await ctx.close();
}

out.checks = checks;
save("keyboard.json", out);
await browser.close();
