import { expect, expectNoIssues, test, waitForHydration } from "./helpers";

const path = "/work/agent-eval-harness";

test("inspect a bundle by keyboard, switch evidence, and reopen it", async ({ page, issues }) => {
  await page.goto(path);
  await waitForHydration(page, ".bundle-tabs button");
  const inspector = page.locator(".bundle-inspector");
  const toggle = inspector.locator(":scope > summary");
  const panel = inspector.getByRole("tabpanel");
  await expect(panel).toHaveCount(0);
  await toggle.focus();
  await toggle.press("Enter");
  await expect(panel).toHaveAccessibleName("Task");
  await expect(panel.locator("pre")).toHaveText("amber\ncedar", { useInnerText: true });
  const task = inspector.getByRole("tab", { name: "Task", exact: true });
  await task.focus();
  await task.press("ArrowRight");
  await expect(panel).toHaveAccessibleName("Trajectory");
  for (const step of await panel.locator("summary").all()) {
    await step.click();
    await expect(step.locator("..").locator("p")).toBeVisible();
  }
  await expect(panel.getByText("records = text.splitlines()", { exact: true })).toBeVisible();
  await inspector.getByRole("tab", { name: "Verifier" }).click();
  await expect(panel.getByRole("row").nth(1).getByRole("cell")).toHaveText(["Fail", "Pass"]);
  await expect(panel.getByRole("row").nth(2).getByRole("cell")).toHaveText(["Pass", "Pass"]);
  await inspector.getByRole("tab", { name: "Verifier" }).press("End");
  await expect(panel).toHaveAccessibleName("Rubric");
  await expect(panel.locator("dt")).toHaveCount(3);
  await toggle.click();
  await expect(panel).toHaveCount(0);
  await toggle.click();
  const rubric = inspector.getByRole("tab", { name: "Rubric" });
  await expect(rubric).toHaveAttribute("aria-selected", "true");
  await rubric.press("ArrowRight");
  await expect(task).toBeFocused();
  await task.press("ArrowLeft");
  await expect(rubric).toBeFocused();
  await rubric.press("Home");
  await expect(task).toBeFocused();
  await expect(page.locator(".arch-node").first()).toHaveAttribute("aria-selected", "true");
  const architecture = page.getByRole("tablist", { name: "Agent Eval Harness architecture" });
  await architecture.getByRole("tab").nth(2).click();
  await expect(architecture.getByRole("tab").nth(2)).toHaveAttribute("aria-selected", "true");
  await expect(task).toHaveAttribute("aria-selected", "true");
  expectNoIssues(issues);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("all four bundle sections and the trajectory evidence remain readable", async ({ page }) => {
    await page.goto(path);
    const inspector = page.locator(".bundle-inspector");
    await inspector.locator(":scope > summary").click();
    await expect(inspector.getByRole("heading", { level: 3 })).toHaveText(["Task", "Trajectory", "Verifier", "Rubric"]);
    const trajectory = inspector.locator("section").filter({ has: page.getByRole("heading", { name: "Trajectory" }) });
    await trajectory.getByText("3. Change the parser", { exact: true }).click();
    await expect(trajectory.getByText("records = text.splitlines()", { exact: true })).toBeVisible();
  });
});
