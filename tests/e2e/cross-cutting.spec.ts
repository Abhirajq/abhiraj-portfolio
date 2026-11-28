import type { Page } from "@playwright/test";
import { nav } from "@/lib/nav";
import { featuredProjects, roles } from "./content-snapshot";
import {
  test,
  expect,
  expectNoIssues,
  findHiddenText,
  findTextOutsideViewport,
  isMobileProject,
  scrollThrough,
  scrollToY,
  waitForHydration,
  PAGES,
} from "./helpers";

const ALL = [...PAGES, "/work/does-not-exist"] as const;
/** Stretched-link rows: the link wraps only the title, so its accessible name is the title. */
const featuredLink = (page: Page, title: string) =>
  page.getByRole("list", { name: "Featured projects" }).getByRole("link", { name: title, exact: true });
const allowFor = (path: string) => (path.includes("does-not-exist") ? [/status of 404/, /^404 GET .*does-not-exist/] : []);

test.describe("console errors, page errors and failed requests", () => {
  for (const path of ALL) {
    test(`none on ${path}`, async ({ page, issues }, testInfo) => {
      test.setTimeout(90_000); // pointer sweep + full scroll; WebKit needs ~40 s under parallel load
      await page.goto(path, { waitUntil: "load" });
      await page.waitForTimeout(1200);
      if (path === "/" && !isMobileProject(testInfo) && testInfo.project.name !== "tablet") {
        // Exercise pointer-driven code: hero trajectory tooltips, cursor ring and work-row previews.
        const vp = page.viewportSize()!;
        for (let x = vp.width * 0.4; x < vp.width; x += 60) {
          for (let y = 120; y < vp.height * 0.8; y += 60) await page.mouse.move(x, y);
        }
        for (const p of featuredProjects) {
          await featuredLink(page, p.title).hover();
          await page.mouse.move(400, 300, { steps: 3 });
        }
      }
      await scrollThrough(page);
      await page.waitForTimeout(800);
      expectNoIssues(issues, allowFor(path));
    });
  }
});

test.describe("no horizontal overflow", () => {
  for (const width of [320, 375, 768, 1024, 1440]) {
    test(`at ${width}px on every page`, async ({ page }, testInfo) => {
      test.skip(isMobileProject(testInfo) || testInfo.project.name === "tablet", "Device projects are checked at their native width.");
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 900 });
      const problems: string[] = [];
      for (const path of ALL) {
        await page.goto(path);
        if (path === "/") {
          // Judge the earlier-work panels in their expanded (visible) state.
          await waitForHydration(page, "#earlier-work button");
          for (const slug of ["multimodal-rag", "audio-deepfake"]) await page.locator(`#earlier-${slug}-button[aria-expanded='false']`).click();
        }
        await scrollThrough(page, 900);
        const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        if (m.sw > m.cw) problems.push(`${path}: documentElement.scrollWidth ${m.sw} > clientWidth ${m.cw}`);
        for (const o of await findTextOutsideViewport(page)) problems.push(`${path}: ${o}`);
      }
      expect(problems).toEqual([]);
    });
  }

  test("at the device's native width on every page, with the menu open", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    test.skip(!isMobileProject(testInfo) && testInfo.project.name !== "tablet", "Desktop projects use the explicit widths above.");
    const problems: string[] = [];
    for (const path of ALL) {
      await page.goto(path);
      if (path === "/") {
        await waitForHydration(page, "#earlier-work button");
        for (const slug of ["multimodal-rag", "audio-deepfake"]) await page.locator(`#earlier-${slug}-button[aria-expanded='false']`).click();
      }
      await scrollThrough(page, 900);
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      if (m.sw > m.cw) problems.push(`${path}: documentElement.scrollWidth ${m.sw} > clientWidth ${m.cw}`);
      for (const o of await findTextOutsideViewport(page)) problems.push(`${path}: ${o}`);
    }
    if (isMobileProject(testInfo)) {
      await waitForHydration(page);
      await scrollToY(page, 0);
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await expect(page.locator("dialog#site-menu")).toHaveAttribute("open", "");
      await page.waitForTimeout(800);
      for (const o of await findTextOutsideViewport(page)) problems.push(`menu: ${o}`);
    }
    expect(problems).toEqual([]);
  });
});

test.describe("prefers-reduced-motion: reduce", () => {
  test.use({ reducedMotion: "reduce" });

  for (const path of ALL) {
    test(`all content is visible without scrolling it into view (${path})`, async ({ page }) => {
      await page.goto(path);
      await waitForHydration(page);
      await page.waitForTimeout(300);
      await expect(page.locator("[data-reveal]:not(.is-in)")).toHaveCount(0);
      expect(await findHiddenText(page, "main")).toEqual([]);
      expect(await findHiddenText(page, "footer")).toEqual([]);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
    });
  }

  test("hero simulation draws a static frame, Re-run completes instantly, cursor ring stays off", async ({ page }, testInfo) => {
    await page.goto("/");
    await waitForHydration(page, ".trajectory-rerun");
    const panel = page.locator(".trajectory-panel");
    await expect(panel).toContainText(/Episodes \d+/, { timeout: 5_000 });
    await page.getByRole("button", { name: "Re-run simulation" }).click();
    await expect(panel).toContainText(/Episodes \d+/);
    await expect(panel).not.toContainText("Running episodes");
    await expect(panel.locator("[aria-live='polite']")).toHaveText(/Re-run complete/);
    if (!isMobileProject(testInfo) && testInfo.project.name !== "tablet") {
      await page.mouse.move(300, 300);
      await page.mouse.move(500, 400, { steps: 5 });
      await expect(page.locator(".cursor-ring")).toHaveAttribute("data-visible", "false");
    }
  });
});

test.describe("JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });

  for (const path of ALL) {
    test(`main content is visible (${path})`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(2800); // CSS-only entrance animations finish
      expect(await page.evaluate(() => document.documentElement.classList.contains("js"))).toBe(false);
      await expect(page.locator("main"), "the page body must be server-rendered HTML").toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await findHiddenText(page, "main")).toEqual([]);
      expect(await findHiddenText(page, "footer")).toEqual([]);
    });
  }

  test("every experience step is shown and there is no dead toggle", async ({ page }) => {
    await page.goto("/");
    for (const role of roles) {
      const items = page.locator(`[id="${role.id}-steps"] > li`);
      await expect(items).toHaveCount(role.points.length);
      for (let i = 0; i < role.points.length; i++) await expect(items.nth(i)).toBeVisible();
    }
    await expect(page.locator(".exp-toggle").first()).toBeHidden();
  });

  test("earlier-work project details are readable", async ({ page }) => {
    await page.goto("/");
    const panel = page.locator("#earlier-multimodal-rag-panel");
    const summary = panel.locator(".earlier-summary");
    expect(await panel.evaluate((el) => (el as HTMLElement).inert), "panel is inert without JS").toBe(false);
    await expect(summary).toBeVisible();
    expect(await summary.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(10);
    await expect(panel.getByRole("link", { name: /repository/i })).toBeVisible();
  });

  test("every architecture stage of a case study is readable", async ({ page }) => {
    const p = featuredProjects[0];
    await page.goto(`/work/${p.slug}`);
    // e00376c: without JS the dead tabs are hidden and a static list (.arch-static) shows every stage.
    const list = page.locator(".arch-static");
    await expect(list).toBeVisible();
    await expect(page.getByRole("tablist")).toBeHidden();
    const missing: string[] = [];
    for (const step of p.architecture) {
      if (!(await list.getByText(step.detail, { exact: true }).isVisible())) missing.push(step.label);
    }
    expect(missing, "stage details not reachable without JS").toEqual([]);
  });

  test("links work: row → case study → next → All work → section", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await featuredLink(page, "Proving Ground").click();
    await expect(page).toHaveURL(/\/work\/proving-ground$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Proving Ground");
    await page.getByRole("navigation", { name: "Next case study" }).getByRole("link", { name: "Task Triad", exact: true }).click();
    await expect(page).toHaveURL(/\/work\/task-triad$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Task Triad");
    await page.getByRole("link", { name: "All work" }).click({ noWaitAfter: true });
    // Assert what the visitor gets (the home document, scrolled to #work) rather than toHaveURL:
    // Playwright's Firefox driver intermittently reports an empty page.url() after this
    // cross-document fragment navigation with JS disabled, even though the page has landed.
    // While the old document unloads, evaluate throws "execution context destroyed": treat as "not yet".
    const settled = async <T,>(fn: () => T, fallback: T) => {
      try {
        return await page.evaluate(fn);
      } catch {
        return fallback;
      }
    };
    await expect
      .poll(() => settled(() => location.pathname + location.hash, "navigating"), { timeout: 45_000 })
      .toBe("/#work");
    await expect
      .poll(() => settled(() => document.getElementById("work")?.getBoundingClientRect().top ?? Infinity, Infinity))
      .toBeLessThan(200);
  });

  test("small screens can still reach every section", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    // e00376c: the dead Menu button is hidden without JS; the footer section index is the navigation.
    await expect.soft(page.getByRole("button", { name: "Menu", exact: true }), "dead Menu button should be hidden without JS").toBeHidden();
    const footerNav = page.getByRole("navigation", { name: "Footer" });
    for (const item of nav) {
      const link = footerNav.getByRole("link", { name: item.label, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", `/#${item.id}`);
    }
    await footerNav.getByRole("link", { name: "Experience", exact: true }).click();
    await expect(page).toHaveURL(/\/#experience$/);
    await expect.poll(() => page.evaluate(() => document.getElementById("experience")!.getBoundingClientRect().top)).toBeLessThan(200);
  });
});

test.describe("links", () => {
  test("internal crawl: every same-origin href resolves (<400) and every #fragment exists", async ({ page, request }) => {
    const found = new Map<string, Set<string>>();
    const ids = new Map<string, Set<string>>();
    const problems: string[] = [];
    for (const path of ALL) {
      await page.goto(path);
      const data = await page.evaluate(() => ({
        links: Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).map((a) => a.href),
        icons: Array.from(document.querySelectorAll<HTMLLinkElement>("link[rel~='icon'], link[rel='manifest'], link[rel='apple-touch-icon']")).map((l) => l.href),
        ids: Array.from(document.querySelectorAll("[id]")).map((e) => e.id),
        origin: location.origin,
      }));
      ids.set(path, new Set(data.ids));
      for (const href of [...data.links, ...data.icons]) {
        const u = new URL(href);
        if (u.origin !== data.origin) continue;
        // Same-page fragment links (#main, #top): only the fragment is checked, on this page.
        if (u.pathname === path && u.hash.length > 1) {
          if (!data.ids.includes(decodeURIComponent(u.hash.slice(1)))) problems.push(`missing ${u.hash} on ${path}`);
          continue;
        }
        if (!found.has(href)) found.set(href, new Set());
        found.get(href)!.add(path);
      }
    }
    const fetched = new Map<string, number>();
    for (const [href, from] of found) {
      const u = new URL(href);
      const key = u.pathname + u.search;
      if (!fetched.has(key)) fetched.set(key, (await request.get(key, { maxRedirects: 5 })).status());
      const status = fetched.get(key)!;
      if (status >= 400) problems.push(`${status} ${key} (linked from ${[...from].join(", ")})`);
      if (u.hash.length > 1) {
        const frag = decodeURIComponent(u.hash.slice(1));
        let targetIds = ids.get(u.pathname);
        if (!targetIds) {
          await page.goto(u.pathname);
          targetIds = new Set(await page.evaluate(() => Array.from(document.querySelectorAll("[id]")).map((e) => e.id)));
          ids.set(u.pathname, targetIds);
        }
        if (!targetIds.has(frag)) problems.push(`missing #${frag} on ${u.pathname} (linked from ${[...from].join(", ")})`);
      }
    }
    test.info().annotations.push({ type: "crawl", description: `${found.size} unique same-origin hrefs, ${fetched.size} distinct URLs fetched` });
    expect(found.size).toBeGreaterThan(10);
    expect(problems).toEqual([]);
  });

  test("metadata routes respond", async ({ request, page }) => {
    for (const path of ["/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/icon.svg"]) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
    await page.goto("/");
    const og = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    expect(og).toBeTruthy();
    const u = new URL(og!);
    const res = await request.get(u.pathname + u.search);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/");
  });

  for (const path of ALL) {
    test(`external links open in a new tab with rel=noopener noreferrer (${path})`, async ({ page }) => {
      await page.goto(path);
      const ext = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
          .filter((a) => /^https?:$/.test(new URL(a.href).protocol) && new URL(a.href).origin !== location.origin)
          .map((a) => ({ href: a.href, target: a.target, rel: a.rel.split(/\s+/), text: a.textContent ?? "" })),
      );
      if (path === "/") expect(ext.length).toBeGreaterThanOrEqual(4);
      const bad = ext.filter((l) => l.target !== "_blank" || !l.rel.includes("noopener") || !l.rel.includes("noreferrer"));
      expect(bad).toEqual([]);
      const unannounced = ext.filter((l) => !l.text.includes("opens in a new tab"));
      expect.soft(unannounced, "external links should announce the new tab").toEqual([]);
    });
  }
});

test.describe("slow network", () => {
  test("400 kbps / 400 ms RTT: h1 renders and the page becomes usable", async ({ page, browserName }, testInfo) => {
    test.skip(browserName !== "chromium", "CDP network emulation is Chromium-only.");
    test.setTimeout(180_000);
    const cdp = await page.context().newCDPSession(page);
    let bytes = 0;
    cdp.on("Network.loadingFinished", (e: { encodedDataLength: number }) => (bytes += e.encodedDataLength));
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 400,
      downloadThroughput: (400 * 1000) / 8,
      uploadThroughput: (400 * 1000) / 8,
    });
    const t0 = Date.now();
    await page.goto("/", { waitUntil: "commit", timeout: 60_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 });
    const tH1 = Date.now() - t0;
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector(".hero-title")!).fontWeight), { timeout: 60_000 }).toBe("800");
    const tStyled = Date.now() - t0;
    await waitForHydration(page, "#earlier-work button", 150_000);
    const tHydrated = Date.now() - t0;
    const btn = page.locator("#earlier-work button").first();
    await btn.click();
    await expect(btn).toHaveAttribute("aria-expanded", "true");
    await page.waitForLoadState("load", { timeout: 120_000 });
    const tLoad = Date.now() - t0;
    const summary = `h1 visible ${tH1} ms, styled ${tStyled} ms, hydrated ${tHydrated} ms, load ${tLoad} ms, ${Math.round(bytes / 1024)} KB transferred`;
    testInfo.annotations.push({ type: "slow-network", description: summary });
    console.log(`[${testInfo.project.name}] slow network: ${summary}`);
    expect(tH1, "h1 should be visible within 10 s on a 400 kbps link").toBeLessThan(10_000);
    expect(tHydrated, "page should be interactive within 60 s").toBeLessThan(60_000);
  });

  test("400 kbps: when hydration is slower than the 3.5 s reveal failsafe, JS-only UI still works afterwards", async ({ page, browserName }, testInfo) => {
    test.skip(browserName !== "chromium", "CDP network emulation is Chromium-only.");
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 844 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
    const t0 = Date.now();
    await page.goto("/", { waitUntil: "commit", timeout: 60_000 });
    await waitForHydration(page, "#earlier-work button", 150_000);
    await waitForHydration(page, "#site-menu", 150_000);
    const tHydrated = Date.now() - t0;
    await page.waitForTimeout(500);
    const state = await page.evaluate(() => {
      const html = document.documentElement;
      const menu = document.querySelector<HTMLElement>("button[aria-controls=\"site-menu\"]")!;
      const panel = document.querySelector<HTMLElement>("#earlier-multimodal-rag-panel")!;
      const btn = document.querySelector<HTMLElement>("#earlier-multimodal-rag-button")!;
      return {
        htmlClass: html.className.split(/\s+/).filter((c) => c === "js" || c === "reveal-ready"),
        menuDisplay: getComputedStyle(menu).display,
        panelHeight: Math.round(panel.getBoundingClientRect().height),
        panelInert: panel.inert,
        expanded: btn.getAttribute("aria-expanded"),
        toggleDisplay: getComputedStyle(document.querySelector(".earlier-toggle")!).display,
      };
    });
    const summary = `hydrated at ${tHydrated} ms; ${JSON.stringify(state)}`;
    testInfo.annotations.push({ type: "slow-hydration", description: summary });
    console.log(`[${testInfo.project.name}] slow hydration: ${summary}`);
    expect.soft(state.htmlClass, "html keeps its js class once the app has hydrated").toContain("js");
    expect.soft(state.menuDisplay, "the Menu button must be available after hydration on a phone").not.toBe("none");
    expect.soft(
      state.panelHeight > 40 && state.panelInert,
      `earlier-work panel is ${state.panelHeight}px tall (visible) but inert: its text and repository link can't be focused or clicked`,
    ).toBe(false);
    await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeVisible();
  });
});

test.describe("title morph (view transitions)", () => {
  test("row → case study → All work morphs the title, ends cleanly and lands at the right scroll position", async ({ page, issues, browserName }, testInfo) => {
    await page.goto("/");
    await waitForHydration(page, "#earlier-work button");
    const supported = await page.evaluate(() => typeof document.startViewTransition === "function");
    testInfo.annotations.push({ type: "view-transitions", description: `${testInfo.project.name}: ${supported ? "supported" : "not supported"}` });
    // Record the view-transition pseudo-elements that animate during the navigation.
    const record = () =>
      page.evaluate(() => {
        const w = window as unknown as { __vt: Set<string>; __vtStop: boolean };
        w.__vt = new Set();
        w.__vtStop = false;
        const loop = () => {
          for (const a of document.getAnimations()) {
            const pe = (a.effect as KeyframeEffect | null)?.pseudoElement;
            if (pe) w.__vt.add(pe);
          }
          if (!w.__vtStop) requestAnimationFrame(loop);
        };
        loop();
        setTimeout(() => (w.__vtStop = true), 2500);
      });
    const seen = () => page.evaluate(() => [...(window as unknown as { __vt?: Set<string> }).__vt ?? []]);

    const row = featuredLink(page, "Proving Ground");
    await row.scrollIntoViewIfNeeded();
    await record();
    await row.click();
    await expect(page).toHaveURL(/\/work\/proving-ground$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Proving Ground");
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 1_500, message: "route change should land at the top" }).toBeLessThan(5);
    await page.waitForTimeout(1200);
    const forward = await seen();
    if (supported && browserName !== "firefox") {
      expect(forward.some((pe) => pe.includes("project-title-proving-ground")), `pseudo-elements: ${forward.join(", ")}`).toBe(true);
    } else if (supported) {
      // Firefox exposes startViewTransition but its transition pseudo-element animations aren't listed by
      // document.getAnimations(), so the morph can't be observed here; the rest of the test still applies.
      testInfo.annotations.push({ type: "note", description: `firefox: morph not observable; saw ${forward.join(" ") || "none"}` });
    }
    expect(await page.evaluate(() => { try { return document.documentElement.matches(":active-view-transition"); } catch { return false; } })).toBe(false);

    await record();
    await page.getByRole("link", { name: "All work" }).click();
    await expect(page).toHaveURL(/\/#work$/);
    await expectScrolledToWork(page);
    await page.waitForTimeout(1200);
    const back = await seen();
    testInfo.annotations.push({ type: "morph", description: `forward: ${forward.join(" ") || "none"} | back: ${back.join(" ") || "none"}` });
    await expect(featuredLink(page, "Proving Ground")).toBeVisible();
    expect(await findHiddenText(page, "main", true)).toEqual([]);

    // Browser Back/Forward across the same pair.
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Proving Ground");
    await page.goForward();
    await expect(page).toHaveURL(/\/#work$/);
    await expect(featuredLink(page, "Proving Ground")).toBeVisible();
    expectNoIssues(issues);
  });
});

async function expectScrolledToWork(page: Page) {
  await expect
    .poll(async () => {
      const t = await page.evaluate(() => document.getElementById("work")!.getBoundingClientRect().top);
      return t > -40 && t < 200;
    }, { timeout: 10_000 })
    .toBe(true);
}

test.describe("history", () => {
  test("back/forward between home and a case study: scroll, state and no errors", async ({ page, issues }) => {
    await page.goto("/");
    await waitForHydration(page, "#earlier-work button");
    // Put some client state on the page: open an earlier-work panel.
    const acc = page.locator("#earlier-audio-deepfake-button");
    await acc.click();
    await expect(acc).toHaveAttribute("aria-expanded", "true");

    const row = featuredLink(page, "Task Triad");
    await row.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await row.click();
    await expect(page).toHaveURL(/\/work\/task-triad$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Task Triad");
    await expect.poll(() => page.evaluate(() => window.scrollY), { message: "case study should open at the top" }).toBeLessThan(50);

    await page.goBack();
    await expect(page).toHaveURL(/localhost:3100\/$/);
    await expect(row, "scroll position restored to the Work list").toBeInViewport({ timeout: 5_000 });
    await page.waitForTimeout(1500);
    expect(await findHiddenText(page, "main", true), "content in view after Back").toEqual([]);
    // aria-expanded and inert must agree whatever was preserved.
    const expanded = await acc.getAttribute("aria-expanded");
    const inert = await page.locator("#earlier-audio-deepfake-panel").evaluate((el) => (el as HTMLElement).inert);
    expect(inert).toBe(expanded !== "true");
    test.info().annotations.push({ type: "state-after-back", description: `accordion aria-expanded=${expanded}` });

    await page.goForward();
    await expect(page).toHaveURL(/\/work\/task-triad$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Task Triad");
    await page.goBack();
    await expect(page).toHaveURL(/localhost:3100\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Solved");
    expectNoIssues(issues);
  });

  test("interrupted navigation: click a case study then immediately go back", async ({ page, issues }) => {
    await page.goto("/work/agent-eval-harness");
    await waitForHydration(page);
    await page.getByRole("link", { name: "All work" }).click();
    await expect(page).toHaveURL(/\/#work$/);
    await waitForHydration(page, "#earlier-work button");
    await featuredLink(page, "Proving Ground").click({ noWaitAfter: true });
    await page.goBack();
    await page.waitForTimeout(2000);
    await expectCoherent(page);
    expectNoIssues(issues);
  });

  test("interrupted navigation: two case studies clicked 30 ms apart, last one wins", async ({ page, issues }) => {
    await page.goto("/");
    await waitForHydration(page, "#earlier-work button");
    await page.evaluate(() => {
      (document.querySelector('a[href="/work/proving-ground"]') as HTMLAnchorElement).click();
      setTimeout(() => (document.querySelector('a[href="/work/task-triad"]') as HTMLAnchorElement | null)?.click(), 30);
    });
    await expect(page).toHaveURL(/\/work\/task-triad$/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Task Triad");
    await page.waitForTimeout(800);
    await expectCoherent(page);
    expectNoIssues(issues);
  });

  test("interrupted navigation: Next case study spammed, then back/forward spammed", async ({ page, issues }, testInfo) => {
    // An extra same-site entry first, so the net single Back below can never leave the site.
    await page.goto("/");
    await page.goto("/work/proving-ground");
    await waitForHydration(page);
    let documentLoads = 0;
    page.on("load", () => documentLoads++);
    // Schedule inside the page and return at once, so a cross-document navigation can't kill the evaluate.
    await page.evaluate(() => {
      for (let i = 0; i < 4; i++) {
        setTimeout(() => (document.querySelector("a.next-case-link") as HTMLAnchorElement | null)?.click(), i * 25);
      }
    });
    await page.waitForTimeout(2500);
    await expectCoherent(page);
    await page.evaluate(() => {
      ["back", "forward", "back", "forward", "back", "forward", "back"].forEach((step, i) =>
        setTimeout(() => (step === "back" ? history.back() : history.forward()), i * 30),
      );
    });
    await page.waitForTimeout(3000);
    await expectCoherent(page);
    testInfo.annotations.push({ type: "history-spam", description: `full document loads during the spam: ${documentLoads}` });
    // WebKit reports a page-data (RSC) fetch that it cancels mid-navigation as an "access control"
    // failure. Under back/forward spam that cancellation is expected, comes from the framework's
    // router, and doesn't affect the page (expectCoherent above checks the visible result).
    expectNoIssues(issues, [/^Fetch API cannot load .*[?&]_rsc=[^ ]* due to access control checks\.$/]);
  });
});

/** The rendered page matches the URL: right h1, content visible, no view transition stuck. */
async function expectCoherent(page: import("@playwright/test").Page) {
  const path = new URL(page.url()).pathname;
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  if (path === "/") await expect(h1).toContainText("Solved");
  else {
    const p = featuredProjects.find((x) => `/work/${x.slug}` === path);
    expect(p, `unexpected path ${path}`).toBeTruthy();
    await expect(h1).toHaveText(p!.title);
  }
  const stuck = await page.evaluate(() => {
    try {
      return document.documentElement.matches(":active-view-transition");
    } catch {
      return false;
    }
  });
  expect(stuck, "a view transition is still active").toBe(false);
  await page.waitForTimeout(900);
  expect(await findHiddenText(page, "main", true), `content in view on ${path}`).toEqual([]);
}

test.describe("footer wordmark", () => {
  // The footer clips overflow, so a too-wide wordmark never shows up as page overflow;
  // measure the name itself against its box instead.
  for (const width of [320, 390, 768, 1024, 1440, 1920, 2560]) {
    test(`shows the full name on one line at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      const m = await page.locator(".footer-wordmark").evaluate((el) => {
        // The visible text is CSS generated content; render the same string inline to measure it.
        const probe = document.createElement("span");
        probe.textContent = el.getAttribute("data-wordmark");
        probe.style.whiteSpace = "nowrap";
        el.appendChild(probe);
        const textW = probe.getBoundingClientRect().width;
        probe.remove();
        return { textW, boxW: el.clientWidth };
      });
      expect(m.textW, "name must fit inside the wordmark box").toBeLessThanOrEqual(m.boxW + 1);
      expect(m.textW, "name should still span most of the line").toBeGreaterThan(m.boxW * 0.9);
    });
  }
});
