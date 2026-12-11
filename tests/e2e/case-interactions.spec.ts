import { test, expect, expectNoIssues, waitForHydration } from "./helpers";

test("illustrative replay advances, reverses, and restarts on demand", async ({ page, issues }) => {
  await page.goto("/work/proving-ground");
  await waitForHydration(page, ".workflow-buttons button");
  const previous = page.getByRole("button", { name: "Previous step" });
  const next = page.getByRole("button", { name: "Next step" });
  const evidence = page.locator(".workflow-controls [aria-live]");
  await expect(previous).toBeDisabled();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(evidence).toContainText("Compare the records");
  await previous.click();
  await expect(evidence).toContainText("The build is green");
  await next.click();
  await next.click();
  await expect(evidence).toContainText("Check the final state");
  await page.getByRole("button", { name: "Replay from start" }).click();
  await expect(previous).toBeDisabled();
  expectNoIssues(issues);
});

test("switching perspectives changes the evidence and the highlighted agent", async ({ page, issues }) => {
  await page.goto("/work/task-triad");
  await waitForHydration(page, ".workflow-buttons button");
  const author = page.getByRole("button", { name: "Author", exact: true });
  const auditor = page.getByRole("button", { name: "Auditor", exact: true });
  const highlight = page.locator(".wf-focus");
  const start = await highlight.getAttribute("x");
  await auditor.click();
  await expect(auditor).toHaveAttribute("aria-pressed", "true");
  await expect(author).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".workflow-controls [aria-live]")).toContainText("withholds");
  await expect(highlight).not.toHaveAttribute("x", start!);
  await author.click();
  await expect(highlight).toHaveAttribute("x", start!);
  expectNoIssues(issues);
});

for (const slug of ["proving-ground", "task-triad", "agent-eval-harness"]) {
  test(`reading rail follows jumps and scrolling on ${slug}`, async ({ page, issues }) => {
    await page.goto(`/work/${slug}`);
    await waitForHydration(page, ".reading-rail");
    const rail = page.getByRole("navigation", { name: "Case study chapters" });
    const menu = rail.locator("summary");
    if (await menu.isVisible()) await menu.click();
    const links = rail.getByRole("link");
    await expect(links).toHaveText(await page.locator(".case-h2").allTextContents());
    await links.filter({ hasText: "My contribution" }).click();
    await expect(page).toHaveURL(new RegExp(`#${slug}-contribution$`));
    await expect(rail.locator('a[aria-current="location"]').first()).toHaveText("My contribution");
    await page.locator(`#${slug}-problem`).evaluate(el => el.scrollIntoView({ behavior: "instant" }));
    await expect(rail.locator('a[aria-current="location"]').first()).toHaveText("The problem");
    expectNoIssues(issues);
  });
}
