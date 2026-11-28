import type { Page } from "@playwright/test";
import { nav } from "@/lib/nav";
import {
  test,
  expect,
  expectNoIssues,
  expectScrolledTo,
  isMobileProject,
  scrollToY,
  waitForHydration,
} from "./helpers";

/** In-page navigation moves keyboard focus into the target section (its heading), WCAG 2.4.3. */
async function expectFocusIn(page: Page, id: string) {
  await expect
    .poll(() => page.evaluate((sid) => !!document.activeElement?.closest(`#${sid}`), id), {
      message: `focus should move into #${id}`,
      timeout: 5_000,
    })
    .toBe(true);
}

test.describe("header navigation (md and up)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(isMobileProject(testInfo), "The primary nav is display:none below md; the mobile menu is covered below.");
    await page.goto("/");
    await waitForHydration(page);
  });

  for (const item of nav) {
    test(`"${item.label}" lands on #${item.id} and is marked current`, async ({ page, issues }) => {
      const link = page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: item.label, exact: true });
      await expect(link).toHaveAttribute("href", `/#${item.id}`);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/#${item.id}$`));
      await expectScrolledTo(page, `#${item.id}`);
      await expect(link).toHaveAttribute("aria-current", "location");
      await expectFocusIn(page, item.id);
      expectNoIssues(issues);
    });
  }

  test("nav links from a case study return to the home section", async ({ page, issues }) => {
    await page.goto("/work/proving-ground");
    await waitForHydration(page);
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Skills", exact: true }).click();
    await expect(page).toHaveURL(/\/#skills$/);
    await expectScrolledTo(page, "#skills");
    await expectFocusIn(page, "skills");
    expectNoIssues(issues);
  });
});

test.describe("header hide on scroll", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    // Hydration attaches props before passive effects run; give the header's scroll listener
    // two frames to subscribe, or a scroll in between is (correctly) treated as the start position.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  });

  test("hides while scrolling down, returns on scroll up", async ({ page }) => {
    const header = page.locator("header.site-header");
    await expect(header).toHaveAttribute("data-hidden", "false");
    await expect(header).toHaveAttribute("data-scrolled", "false");

    await scrollToY(page, 1600);
    await expect(header).toHaveAttribute("data-hidden", "true");
    await expect(header).toHaveAttribute("data-scrolled", "true");
    await expect.poll(() => header.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(1);

    await scrollToY(page, 1300);
    await expect(header).toHaveAttribute("data-hidden", "false");
    await expect.poll(() => header.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-0.5);
  });

  test("ignores direction changes smaller than 12 px", async ({ page }) => {
    const header = page.locator("header.site-header");
    await scrollToY(page, 1600);
    await expect(header).toHaveAttribute("data-hidden", "true");
    await scrollToY(page, 1592); // 8 px up: below the threshold
    await page.waitForTimeout(250);
    await expect(header).toHaveAttribute("data-hidden", "true");
    await scrollToY(page, 1570); // 30 px up in total
    await expect(header).toHaveAttribute("data-hidden", "false");
    await scrollToY(page, 1578); // 8 px down: still shown
    await page.waitForTimeout(250);
    await expect(header).toHaveAttribute("data-hidden", "false");
  });

  test("stays visible near the top of the page even when scrolling down", async ({ page }) => {
    const header = page.locator("header.site-header");
    await scrollToY(page, 200);
    await page.waitForTimeout(150);
    await scrollToY(page, 420);
    await page.waitForTimeout(150);
    await expect(header).toHaveAttribute("data-hidden", "false");
  });

  test("keyboard focus moving into the hidden header makes it visible (WCAG 2.4.11)", async ({ page, browserName }) => {
    const header = page.locator("header.site-header");
    // Keep scrolling down until the header hides (robust to the listener subscribing late under load).
    let y = 2300;
    await expect
      .poll(async () => {
        y += 100;
        await scrollToY(page, y);
        return header.getAttribute("data-hidden");
      })
      .toBe("true");
    // Focus is in main content; Shift+Tab walks back into the header's last control.
    await page.evaluate(() => (document.getElementById("main") as HTMLElement).focus({ preventScroll: true }));
    await page.keyboard.press("Shift+Tab");
    let inHeader = await page.evaluate(() => !!document.activeElement?.closest("header.site-header"));
    if (!inHeader && browserName === "webkit") {
      // WebKit doesn't Tab to links by default, and at >= 640 px every header control is a link.
      test.info().annotations.push({ type: "note", description: "WebKit skipped header links on Shift+Tab; focusing the last one directly." });
      await page.locator("header.site-header a").last().focus();
      inHeader = true;
    }
    expect(inHeader, "Shift+Tab from main should land on a header control").toBe(true);
    await expect
      .poll(() => page.evaluate(() => document.activeElement!.getBoundingClientRect().top), {
        message: "the focused header control must be on screen",
        timeout: 3_000,
      })
      .toBeGreaterThanOrEqual(0);
  });
});

test.describe("skip link", () => {
  for (const path of ["/", "/work/agent-eval-harness"]) {
    test(`is the first tab stop, becomes visible and moves focus to main (${path})`, async ({ page, browserName }) => {
      await page.goto(path);
      await waitForHydration(page);
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip to content" });
      if (browserName === "webkit" && !(await skip.evaluate((el) => el === document.activeElement))) {
        test.info().annotations.push({ type: "note", description: "WebKit did not move Tab focus to a link; focusing it directly." });
        await skip.focus();
      }
      await expect(skip).toBeFocused();
      await expect.poll(() => skip.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#main$/);
      await expect(page.locator("#main")).toBeFocused();
    });
  }
});

test.describe("mobile menu", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
  });

  test("opens as a modal dialog with focus inside, Close returns focus to Menu", async ({ page, issues }) => {
    const menuButton = page.getByRole("button", { name: "Menu", exact: true });
    const dialog = page.locator("dialog#site-menu");
    await expect(dialog).not.toHaveAttribute("open", "");
    await menuButton.click();
    await expect(dialog).toHaveAttribute("open", "");
    expect(await dialog.evaluate((d) => d.matches(":modal"))).toBe(true);
    await expect(page.getByRole("dialog", { name: "Site menu" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(dialog.getByRole("navigation", { name: "Mobile" }).getByRole("link")).toHaveCount(nav.length);

    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).not.toHaveAttribute("open", "");
    await expect(menuButton).toBeFocused();
    expectNoIssues(issues);
  });

  test("Escape closes it and focus returns to Menu", async ({ page }) => {
    const menuButton = page.getByRole("button", { name: "Menu", exact: true });
    const dialog = page.locator("dialog#site-menu");
    await menuButton.click();
    await expect(dialog).toHaveAttribute("open", "");
    await page.keyboard.press("Escape");
    await expect(dialog).not.toHaveAttribute("open", "");
    await expect(menuButton).toBeFocused();
  });

  for (const item of nav) {
    test(`link "${item.label}" closes the menu and lands on #${item.id}`, async ({ page, issues }) => {
      const dialog = page.locator("dialog#site-menu");
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await dialog.getByRole("link", { name: new RegExp(`${item.label}$`) }).click();
      await expect(dialog).not.toHaveAttribute("open", "");
      await expect(page).toHaveURL(new RegExp(`/#${item.id}$`));
      await expectScrolledTo(page, `#${item.id}`);
      // Focus goes to the chosen section, not back to the (now off-screen) Menu button.
      await expectFocusIn(page, item.id);
      expectNoIssues(issues);
    });
  }

  test("focus is trapped: Tab never reaches the page behind", async ({ page }) => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const dialog = page.locator("dialog#site-menu");
    await expect(dialog).toHaveAttribute("open", "");
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => {
        const a = document.activeElement;
        if (!a || a === document.body || a === document.documentElement) return "body";
        return a.closest("dialog#site-menu") ? "dialog" : `outside:${a.tagName}:${a.textContent?.trim().slice(0, 30)}`;
      });
      expect(where, `Tab #${i + 1}`).not.toMatch(/^outside/);
    }
  });

  test("the page behind the open menu does not scroll", async ({ page, browserName }, testInfo) => {
    test.skip(
      browserName === "webkit" && !!testInfo.project.use.isMobile,
      "Playwright cannot synthesize wheel input in mobile WebKit (iPhone and iPad projects).",
    );
    await scrollToY(page, 0);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator("dialog#site-menu")).toHaveAttribute("open", "");
    await page.waitForTimeout(350);
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.move(195, 420);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => window.scrollY);
    expect(after, `document scrolled from ${before} to ${after} behind the modal menu`).toBe(before);
  });

  test("closing keeps the reader's scroll position", async ({ page }) => {
    await scrollToY(page, 2000);
    await page.waitForTimeout(200); // let the rAF-throttled scroll handler see 2000 before scrolling up
    await scrollToY(page, 1800); // scroll up so the header (and Menu) is shown
    const header = page.locator("header.site-header");
    await expect(header).toHaveAttribute("data-hidden", "false");
    const y = await page.evaluate(() => window.scrollY);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog#site-menu")).not.toHaveAttribute("open", "");
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(4);
  });
});
