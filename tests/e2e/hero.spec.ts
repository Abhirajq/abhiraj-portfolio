import { profile } from "./content-snapshot";
import { test, expect, expectNoIssues, expectScrolledTo, waitForHydration } from "./helpers";

test.describe("hero", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page, ".trajectory-rerun");
  });

  test("renders the single h1 with the name, role and headline", async ({ page }) => {
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toContainText(profile.name);
    await expect(h1).toContainText(profile.role);
    // No current employer in the hero: the most recent role has ended.
    await expect(h1).not.toContainText(profile.organization);
    for (const word of profile.headline.split(" ")) await expect(h1).toContainText(word);
    await expect(page.locator("#hero")).toContainText(profile.lead);
  });

  test("open-to-work badge states the start date and leads to contact", async ({ page, issues }) => {
    test.skip(!profile.availability, "availability is not set");
    const badge = page.locator("#hero").getByRole("link", { name: /^Open to work/ });
    await expect(badge).toHaveAttribute("href", "#contact");
    await expect(badge).toHaveText(/Open to work.*(from [A-Z][a-z]{2} \d{4}|available now)/);
    await badge.click();
    await expect(page).toHaveURL(/#contact$/);
    await expectScrolledTo(page, "#contact");
    await expect(page.locator("#contact")).toContainText("Availability");
    await expect(page.locator("#contact")).toContainText(/Open to work( from [A-Z][a-z]{2} \d{4}|, available now)/);
    expectNoIssues(issues);
  });

  test('"See the work" goes to #work', async ({ page, issues }) => {
    const cta = page.locator("#hero").getByRole("link", { name: "See the work" });
    await expect(cta).toHaveAttribute("href", "#work");
    await cta.click();
    await expect(page).toHaveURL(/#work$/);
    await expectScrolledTo(page, "#work");
    expectNoIssues(issues);
  });

  test("résumé links point at a real PDF", async ({ page, request }) => {
    const hero = page.locator("#hero").getByRole("link", { name: "Résumé (PDF)" });
    await expect(hero).toHaveAttribute("href", profile.resume.href);
    await expect(hero).toHaveAttribute("download", profile.resume.fileName);

    const hrefs = await page.locator(`a[href$=".pdf"]`).evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
    expect(hrefs).toEqual([profile.resume.href]);

    const res = await request.get(profile.resume.href);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
    const body = await res.body();
    expect(body.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(body.length).toBeGreaterThan(10_000);
  });

  test("simulation finishes a run, Re-run starts a new one and announces the result", async ({ page, issues }) => {
    const panel = page.locator(".trajectory-panel");
    await expect(panel).toContainText(/Episodes \d+/, { timeout: 20_000 });

    // The canvas actually drew something.
    const painted = await page.locator("canvas.trajectory-canvas").evaluate((c: HTMLCanvasElement) => {
      const ctx = c.getContext("2d")!;
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < data.length; i += 4 * 7) if (data[i] > 0) n++;
      return { w: c.width, h: c.height, n };
    });
    expect(painted.w).toBeGreaterThan(0);
    expect(painted.n).toBeGreaterThan(50);

    await page.getByRole("button", { name: "Re-run simulation" }).click();
    await expect(panel).toContainText("Running episodes…");
    await expect(panel).toContainText(/Episodes \d+/, { timeout: 20_000 });
    const live = panel.locator("[aria-live='polite']");
    await expect(live).toHaveText(/Re-run complete: \d+ of \d+ simulated episodes solved\./);
    expectNoIssues(issues);
  });

  test("Re-run survives 30 rapid clicks and the readout stays consistent", async ({ page, issues }) => {
    const button = page.getByRole("button", { name: "Re-run simulation" });
    const panel = page.locator(".trajectory-panel");
    for (let i = 0; i < 15; i++) await button.click({ delay: 0 });
    // Plus a burst within a single task.
    await button.evaluate((b: HTMLButtonElement) => {
      for (let i = 0; i < 15; i++) b.click();
    });
    await expect(panel).toContainText(/Episodes \d+/, { timeout: 25_000 });
    const text = (await panel.locator("p.data-mono").innerText()).replace(/\s+/g, " ");
    const m = /Episodes (\d+).*Solved (\d+).*pass rate ([\d.]+)%/.exec(text);
    expect(m, `readout: ${text}`).not.toBeNull();
    const [episodes, solved, rate] = [Number(m![1]), Number(m![2]), Number(m![3])];
    expect(solved).toBeLessThanOrEqual(episodes);
    expect(rate).toBe(Number(((solved / episodes) * 100).toFixed(1)));
    const live = await panel.locator("[aria-live='polite']").innerText();
    expect(live).toContain(`${solved} of ${episodes}`);
    expectNoIssues(issues);
  });

  test("Pause toggle freezes a running simulation and resumes it (aria-pressed)", async ({ page, issues }) => {
    const panel = page.locator(".trajectory-panel");
    const pauseBtn = page.getByRole("button", { name: "Pause" });
    await expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "Re-run simulation" }).click();
    await expect(panel).toContainText("Running episodes…");
    await pauseBtn.click();
    await expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    const signature = () =>
      page.locator("canvas.trajectory-canvas").evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        let h = 0;
        for (let i = 0; i < d.length; i += 4 * 13) h = (h * 31 + d[i] + d[i + 3]) >>> 0;
        return h;
      });
    await page.waitForTimeout(150);
    const a = await signature();
    await page.waitForTimeout(900);
    expect(await signature(), "canvas must not change while paused").toBe(a);
    await expect(panel).toContainText("Running episodes…");

    await pauseBtn.click();
    await expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    await expect(panel).toContainText(/Episodes \d+/, { timeout: 20_000 });
    expectNoIssues(issues);
  });

  test("automatic re-runs stop after three runs in total", async ({ page, issues }, testInfo) => {
    test.skip(/mobile|tablet/.test(testInfo.project.name), "Timer logic is viewport-independent; desktop projects only.");
    test.setTimeout(120_000);
    const readout = page.locator(".trajectory-panel p.data-mono");
    // Right after hydration the first run is pending, running or just finished: count it as run 1,
    // then count every later transition into "Running episodes…".
    await readout.evaluate((el) => {
      const w = window as unknown as { __runs: number; __last: string };
      w.__last = el.textContent ?? "";
      w.__runs = 1;
      new MutationObserver(() => {
        const t = el.textContent ?? "";
        if (t.includes("Running") && !w.__last.includes("Running")) w.__runs += 1;
        w.__last = t;
      }).observe(el, { childList: true, subtree: true, characterData: true });
    });
    const runs = () => page.evaluate(() => (window as unknown as { __runs: number }).__runs);
    await expect.poll(runs, { timeout: 70_000, intervals: [1000] }).toBe(3);
    await expect(readout).toContainText(/Episodes \d+/, { timeout: 20_000 });
    // Well past the 7 s gap: no fourth run starts.
    await page.waitForTimeout(10_000);
    expect(await runs()).toBe(3);
    await expect(readout).toContainText(/Episodes \d+/);
    expectNoIssues(issues);
  });
});
