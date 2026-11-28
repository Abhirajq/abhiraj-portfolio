import fs from "node:fs";
import path from "node:path";
import { earlierProjects, featuredProjects, getNextFeatured, sectionCopy, type Project } from "./content-snapshot";
import type { Page } from "@playwright/test";
import { test, expect, expectNoIssues, expectScrolledTo, isChromium, waitForHydration, NOT_FOUND_PATHS } from "./helpers";

/** Stretched-link rows: the link wraps only the title, so its accessible name is the title. */
const featuredLink = (page: Page, title: string) =>
  page.getByRole("list", { name: "Featured projects" }).getByRole("link", { name: title, exact: true });

function expectedChapters(p: Project) {
  return [
    "The problem",
    "Approach",
    "Architecture",
    ...(p.example ? ["Example"] : []),
    "My contribution",
    "Challenges",
    "Outcome",
    "Sources",
    "Links",
  ];
}

test.describe("work on the home page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page, "#earlier-work button");
  });

  test("three featured rows link to their case studies, in order", async ({ page }) => {
    const rows = page.getByRole("list", { name: "Featured projects" }).getByRole("link");
    await expect(rows).toHaveCount(3);
    expect(featuredProjects.map((p) => p.slug)).toEqual(["proving-ground", "task-triad", "agent-eval-harness"]);
    for (const [i, p] of featuredProjects.entries()) {
      await expect(rows.nth(i)).toHaveAttribute("href", `/work/${p.slug}`);
      await expect(rows.nth(i)).toHaveAccessibleName(p.title);
      await expect(rows.nth(i)).not.toHaveAttribute("aria-label", /.*/);
      await expect(rows.nth(i)).toHaveAccessibleDescription(p.tagline);
    }
  });

  test("the whole row stays clickable (stretched link): clicking the tagline opens the case study", async ({ page, issues }) => {
    const p = featuredProjects[1];
    const tagline = page.locator(`[id="work-${p.slug}-tagline"]`);
    await tagline.scrollIntoViewIfNeeded();
    const box = (await tagline.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(new RegExp(`/work/${p.slug}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
    expectNoIssues(issues);
  });

  for (const p of featuredProjects) {
    test(`clicking the ${p.title} row opens /work/${p.slug}`, async ({ page, issues }) => {
      await featuredLink(page, p.title).click();
      await expect(page).toHaveURL(new RegExp(`/work/${p.slug}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
      expectNoIssues(issues);
    });
  }

  test("earlier-work disclosures toggle aria-expanded and inert together", async ({ page }) => {
    const [a, b] = earlierProjects;
    const btnA = page.locator(`#earlier-${a.slug}-button`);
    const btnB = page.locator(`#earlier-${b.slug}-button`);
    const panelA = page.locator(`#earlier-${a.slug}-panel`);
    const panelB = page.locator(`#earlier-${b.slug}-panel`);

    await expect(btnA).toHaveAttribute("aria-expanded", "false");
    await expect(btnB).toHaveAttribute("aria-expanded", "false");
    await expect(btnA).toHaveAttribute("aria-controls", `earlier-${a.slug}-panel`);
    expect(await panelA.evaluate((el) => (el as HTMLElement).inert)).toBe(true);

    await btnA.click();
    await expect(btnA).toHaveAttribute("aria-expanded", "true");
    expect(await panelA.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
    await expect(panelA.getByText(a.summary)).toBeVisible();
    await expect.poll(() => panelA.locator(".earlier-body").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    await expect(page.getByRole("region", { name: new RegExp(a.title) })).toBeVisible();

    // e00376c: each item is an independent disclosure (opening B leaves A as it was).
    await btnB.click();
    await expect(btnB).toHaveAttribute("aria-expanded", "true");
    for (const [btn, panel] of [[btnA, panelA], [btnB, panelB]] as const) {
      const expanded = (await btn.getAttribute("aria-expanded")) === "true";
      expect(await panel.evaluate((el) => (el as HTMLElement).inert)).toBe(!expanded);
    }
    await btnA.click();
    await expect(btnA).toHaveAttribute("aria-expanded", "false");
    expect(await panelA.evaluate((el) => (el as HTMLElement).inert)).toBe(true);

    // Keyboard toggling.
    await btnB.focus();
    await page.keyboard.press("Enter");
    await expect(btnB).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Space");
    await expect(btnB).toHaveAttribute("aria-expanded", "true");

    // External repository link inside the open panel.
    const repo = panelB.getByRole("link", { name: /repository/i });
    await expect(repo).toHaveAttribute("href", b.links[0].href);
    await expect(repo).toHaveAttribute("target", "_blank");
  });

  test("collapsed earlier-work panels are skipped by Tab", async ({ page }) => {
    const [a, b] = earlierProjects;
    await page.locator(`#earlier-${a.slug}-button`).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(`#earlier-${b.slug}-button`)).toBeFocused();
  });
});

for (const p of featuredProjects) {
  test.describe(`case study /work/${p.slug}`, () => {
    test.beforeEach(async ({ page }) => {
      const res = await page.goto(`/work/${p.slug}`);
      expect(res?.status()).toBe(200);
      await waitForHydration(page, "[role=tab]");
    });

    test("renders h1, meta, chapters in order with sequential indices", async ({ page, issues }) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
      await expect(page).toHaveTitle(new RegExp(`^${p.title}: ${p.category}`));
      await expect(page.locator(".case-hero")).toContainText(p.tagline);
      await expect(page.locator(".case-meta")).toContainText(p.status);
      const chapters = expectedChapters(p);
      await expect(page.locator("section.case-section h2")).toHaveText(chapters);
      const indices = await page.locator("section.case-section > p .text-signal").allInnerTexts();
      expect(indices).toEqual(chapters.map((_, i) => String(i + 1).padStart(2, "0")));
      for (const para of p.problem) await expect(page.locator(`#${p.slug}-problem`).locator("..")).toContainText(para);
      await expect(page.locator(".ledger-row")).toHaveCount(p.sources.length);
      if (p.links.length) {
        for (const l of p.links) {
          const a = page.locator(`.case-section a[href="${l.href}"]`);
          await expect(a).toHaveAttribute("target", "_blank");
        }
      } else {
        await expect(page.getByText(sectionCopy.caseStudy.privateSource)).toBeVisible();
      }
      expectNoIssues(issues);
    });

    test("architecture tabs: click selects and updates the panel", async ({ page }) => {
      const tablist = page.getByRole("tablist", { name: `${p.title} architecture` });
      const tabs = tablist.getByRole("tab");
      const panel = page.getByRole("tabpanel");
      await expect(tabs).toHaveCount(p.architecture.length);
      await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
      await expect(panel).toContainText(p.architecture[0].detail);

      for (const i of [2, p.architecture.length - 1, 0]) {
        await tabs.nth(i).click();
        await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
        await expect(tabs.nth(i)).toHaveAttribute("tabindex", "0");
        await expect(page.locator("[role=tab][aria-selected=true]")).toHaveCount(1);
        await expect(panel).toContainText(p.architecture[i].label);
        await expect(panel).toContainText(p.architecture[i].detail);
        await expect(panel).toContainText(`Stage ${String(i + 1).padStart(2, "0")}`);
        await expect(panel).toHaveAttribute("aria-labelledby", (await tabs.nth(i).getAttribute("id"))!);
      }
    });

    test("architecture tabs: ArrowLeft/Right wrap, Home/End jump, focus follows", async ({ page }) => {
      const tabs = page.getByRole("tablist", { name: `${p.title} architecture` }).getByRole("tab");
      const n = p.architecture.length;
      const panel = page.getByRole("tabpanel");
      await tabs.first().focus();

      const expectAt = async (i: number) => {
        await expect(tabs.nth(i)).toBeFocused();
        await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
        await expect(panel).toContainText(p.architecture[i].detail);
        for (let j = 0; j < n; j++) await expect(tabs.nth(j)).toHaveAttribute("tabindex", j === i ? "0" : "-1");
      };

      await page.keyboard.press("ArrowRight");
      await expectAt(1);
      await page.keyboard.press("ArrowLeft");
      await expectAt(0);
      await page.keyboard.press("ArrowLeft");
      await expectAt(n - 1);
      await page.keyboard.press("ArrowRight");
      await expectAt(0);
      await page.keyboard.press("End");
      await expectAt(n - 1);
      await page.keyboard.press("Home");
      await expectAt(0);
      // Tab leaves the tablist and lands on the panel (tabindex=0).
      await page.keyboard.press("Tab");
      await expect(panel).toBeFocused();
    });

    test('"All work" returns to the home page work section', async ({ page, issues }) => {
      await page.getByRole("link", { name: "All work" }).click();
      await expect(page).toHaveURL(/\/#work$/);
      await expectScrolledTo(page, "#work");
      expectNoIssues(issues);
    });

    test("next case study link points to the next featured project", async ({ page, issues }) => {
      const next = getNextFeatured(p.slug);
      const link = page.getByRole("navigation", { name: "Next case study" }).getByRole("link", { name: next.title, exact: true });
      await expect(link).toHaveAttribute("href", `/work/${next.slug}`);
      await expect(link).toHaveAccessibleDescription(next.tagline);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/work/${next.slug}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(next.title);
      // A client navigation should land at the top of the new case study.
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
      expectNoIssues(issues);
    });
  });
}

test("next-case-study chain visits every featured project and wraps", async ({ page, issues }) => {
  await page.goto(`/work/${featuredProjects[0].slug}`);
  await waitForHydration(page);
  const visited: string[] = [];
  for (let i = 0; i <= featuredProjects.length; i++) {
    const h1 = await page.getByRole("heading", { level: 1 }).innerText();
    visited.push(h1);
    if (i === featuredProjects.length) break;
    await page.getByRole("navigation", { name: "Next case study" }).getByRole("link").click();
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(h1);
  }
  expect(visited).toEqual([...featuredProjects.map((p) => p.title), featuredProjects[0].title]);
  expectNoIssues(issues);
});

test("next case study: the whole block is clickable (stretched link)", async ({ page, issues }) => {
  await page.goto("/work/task-triad");
  await waitForHydration(page);
  const tagline = page.locator("#task-triad-next-tagline");
  await tagline.scrollIntoViewIfNeeded();
  const box = (await tagline.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/work\/agent-eval-harness$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Agent Eval Harness");
  expectNoIssues(issues);
});

test.describe("not found", () => {
  for (const path of NOT_FOUND_PATHS) {
    test(`${path} is a real 404 page`, async ({ page, issues }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Task not\s*found\./);
      await expect(page).toHaveTitle(/^Not found/);
      await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
      await page.getByRole("link", { name: "Back to the start" }).click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Solved");
      expectNoIssues(issues, [/status of 404/, /^404 GET .*\/work\//]);
    });
  }

  test("a never-requested unknown slug answers 404 on the first request", async ({ request }, testInfo) => {
    test.skip(!isChromium(testInfo) || testInfo.project.name !== "chromium", "Server-side status check; runs once (it writes a cache entry per slug).");
    const slug = `qa-fresh-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const first = await request.get(`/work/${slug}`);
    const second = await request.get(`/work/${slug}`);
    expect.soft(second.status(), "second request").toBe(404);
    // QA-02: an arbitrary URL must not be persisted server-side. Checkable only when the server
    // under test runs from this checkout (local `next start` on .next/).
    const cacheRoot = path.join(process.cwd(), ".next", "server", "route-cache");
    if (fs.existsSync(cacheRoot)) {
      const persisted = fs
        .readdirSync(cacheRoot, { recursive: true, encoding: "utf8" })
        .filter((f) => f.includes(slug));
      testInfo.annotations.push({ type: "route-cache", description: persisted.join(", ") || "none" });
      expect.soft(persisted, `files written to .next/server/route-cache for /work/${slug}`).toEqual([]);
    }
    expect(first.status(), "first request for a never-seen slug").toBe(404);
  });

  test("unknown /work/* slugs get a full server-rendered 404 document on the first request", async ({ request }) => {
    for (const slug of [`qa-doc-${Date.now().toString(36)}`, "multimodal-rag", "Proving Ground", "proving-ground%2Fx"]) {
      const res = await request.get(`/work/${slug}`);
      expect(res.status(), slug).toBe(404);
      const html = await res.text();
      expect(html, `${slug}: <html lang>`).toMatch(/<html[^>]*\slang="en"/);
      expect(html, `${slug}: <title>`).toMatch(/<title>Not found[^<]*<\/title>/);
      expect(html, `${slug}: <main>`).toContain('<main id="main"');
      expect(html, `${slug}: h1 in HTML`).toContain("Task not");
      expect(html).not.toContain('id="__next_error__"');
    }
  });

  test("a top-level unknown path is a 404", async ({ request }) => {
    const res = await request.get(`/definitely-not-a-page-${Date.now()}`);
    expect(res.status()).toBe(404);
  });
});
