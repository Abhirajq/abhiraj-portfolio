import { evidenceSources, roles, skillGroups, type Skill } from "./content-snapshot";
import { test, expect, expectNoIssues, waitForHydration } from "./helpers";

const allSkills = skillGroups.flatMap((g) => g.skills);
const label = new Map(evidenceSources.map((s) => [s.id, s.label]));
const href = new Map(evidenceSources.map((s) => [s.id, s.href]));
/** Same ordering rule as the component: demonstrated uses first, résumé last. */
const ordered = (s: Skill) => [...s.evidence].sort((a, b) => Number(a === "resume") - Number(b === "resume"));
const usedCount = (s: Skill) => s.evidence.filter((e) => e !== "resume").length;

test.describe("experience", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#experience");
    await waitForHydration(page, ".exp-toggle");
  });

  for (const role of roles) {
    test(`${role.title}: "Show all ${role.points.length} steps" toggles every step`, async ({ page, issues }) => {
      const list = page.locator(`[id="${role.id}-steps"]`);
      const toggle = page.locator(`button[aria-controls="${role.id}-steps"]`);
      const items = list.locator("> li");
      await expect(items).toHaveCount(role.points.length);
      await expect(toggle).toHaveText(new RegExp(`Show all ${role.points.length} steps`));
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      for (let i = 0; i < role.points.length; i++) {
        if (i < 3) await expect(items.nth(i)).toBeVisible();
        else await expect(items.nth(i)).toBeHidden();
      }

      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(toggle).toHaveText(/Show fewer steps/);
      for (let i = 0; i < role.points.length; i++) {
        await expect(items.nth(i)).toBeVisible();
        await expect(items.nth(i)).toContainText(role.points[i]);
      }
      // Revealed extras must actually become opaque once scrolled into view (they carry data-reveal).
      // Centered, not just "if needed": reveals ignore the bottom 8% of the viewport by design.
      await items.last().evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior }));
      await expect
        .poll(() => items.last().evaluate((el) => getComputedStyle(el).opacity), { timeout: 5_000 })
        .toBe("1");

      // Collapse from the keyboard: focus must stay on the toggle (WebKit doesn't focus buttons on click).
      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(items.nth(3)).toBeHidden();
      await expect(toggle).toBeFocused();
      expectNoIssues(issues);
    });
  }
});

test.describe("skills matrix (lg and up)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#skills");
    const width = page.viewportSize()?.width ?? 0;
    test.skip(width < 1024, "Matrix renders from lg (1024px); smaller viewports get the list.");
    await waitForHydration(page, "button.matrix-skill");
  });

  const panelOf = (page: import("@playwright/test").Page) => page.getByRole("complementary", { name: "Selected skill" });

  async function expectPanel(page: import("@playwright/test").Page, skill: Skill) {
    const panel = panelOf(page);
    await expect(panel.locator("p.text-h3")).toHaveText(skill.name);
    const n = usedCount(skill);
    const onResume = skill.evidence.includes("resume");
    await expect(panel.locator("p.data-mono").first()).toHaveText(
      n === 0 ? "Listed on résumé only" : `Used in ${n} ${n === 1 ? "place" : "places"}${onResume ? " · on résumé" : ""}`,
    );
    const links = panel.getByRole("link");
    await expect(links).toHaveCount(skill.evidence.length);
    const ids = ordered(skill);
    for (const [i, id] of ids.entries()) {
      await expect(links.nth(i)).toContainText(label.get(id)!);
      await expect(links.nth(i)).toHaveAttribute("href", href.get(id)!);
    }
  }

  test("table has one row per skill and the first is selected", async ({ page }) => {
    const buttons = page.locator("table.matrix button.matrix-skill");
    await expect(buttons).toHaveCount(allSkills.length);
    await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
    await expectPanel(page, allSkills[0]);
  });

  for (const name of ["Docker", "C++", "RAG", "Git"]) {
    test(`selecting "${name}" updates the detail panel`, async ({ page, issues }) => {
      const skill = allSkills.find((s) => s.name === name)!;
      const button = page.locator("table.matrix").getByRole("button", { name, exact: true });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("table.matrix button[aria-pressed=true]")).toHaveCount(1);
      await expectPanel(page, skill);
      // Cells say where the skill is used, for screen readers.
      const row = page.locator("table.matrix tr", { has: page.getByRole("button", { name, exact: true }) });
      await expect(row.locator("td .sr-only").filter({ hasText: /^Used in / })).toHaveCount(usedCount(skill));
      expectNoIssues(issues);
    });
  }

  test("roving focus: ArrowDown/Up, Home, End select and focus rows", async ({ page }) => {
    const buttons = page.locator("table.matrix button.matrix-skill");
    await buttons.first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(buttons.nth(1)).toBeFocused();
    await expect(buttons.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expectPanel(page, allSkills[1]);
    await page.keyboard.press("End");
    await expect(buttons.last()).toBeFocused();
    await expectPanel(page, allSkills[allSkills.length - 1]);
    await page.keyboard.press("ArrowDown");
    await expect(buttons.last()).toBeFocused();
    await page.keyboard.press("Home");
    await expect(buttons.first()).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(buttons.first()).toBeFocused();
    await expectPanel(page, allSkills[0]);
    // Only the selected row is a tab stop.
    await expect(page.locator("table.matrix button.matrix-skill[tabindex='0']")).toHaveCount(1);
  });

  test("evidence link in the panel navigates to the case study", async ({ page, issues }) => {
    await page.locator("table.matrix").getByRole("button", { name: "Docker", exact: true }).click();
    await panelOf(page).getByRole("link", { name: /Proving Ground/ }).click();
    await expect(page).toHaveURL(/\/work\/proving-ground$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Proving Ground");
    expectNoIssues(issues);
  });
});

test.describe("skills list (below lg)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#skills");
    const width = page.viewportSize()?.width ?? 0;
    test.skip(width >= 1024, "List renders below lg.");
  });

  test("every skill is listed with its evidence chips and the matrix is hidden", async ({ page }) => {
    await expect(page.locator("table.matrix")).toBeHidden();
    for (const group of skillGroups) {
      await expect(page.locator("#skills h3", { hasText: group.label })).toBeVisible();
    }
    for (const skill of allSkills) {
      const chips = page.getByRole("list", { name: `Evidence for ${skill.name}`, exact: true }).getByRole("listitem");
      await expect(chips).toHaveText(ordered(skill).map((id) => label.get(id)!));
    }
  });
});
