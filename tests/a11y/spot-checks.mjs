// Small regression spot checks. Usage: node tests/a11y/spot-checks.mjs → results/spot-checks.json
import { VIEWPORTS, launch, open, save, sleep } from "./lib.mjs";
const browser = await launch();
const out = {};

// aria-orientation follows the layout (vertical below 64rem).
for (const [vp, opts] of Object.entries(VIEWPORTS)) {
  const ctx = await browser.newContext({ ...opts });
  const page = await ctx.newPage();
  await open(page, "/work/proving-ground", { reveal: false });
  out[`orientation@${vp}`] = await page.evaluate(() => {
    const tl = document.querySelector("[role=tablist]");
    const tabs = [...tl.querySelectorAll("[role=tab]")].map((t) => t.getBoundingClientRect());
    return { ariaOrientation: tl.getAttribute("aria-orientation"), laidOut: tabs[1].top > tabs[0].top + 5 ? "vertical" : "horizontal" };
  });
  // Keyboard on the vertical list: ArrowDown moves.
  await page.getByRole("tab").first().focus();
  await page.keyboard.press("ArrowDown");
  await sleep(200);
  out[`orientation@${vp}`].arrowDownSelects = await page.evaluate(() => document.activeElement.getAttribute("aria-selected") === "true" && document.activeElement.textContent.includes("02"));
  console.log(vp, JSON.stringify(out[`orientation@${vp}`]));
  await ctx.close();
}

// Footer "Index" link from a case study (cross-page) vs. on the home page (same page).
{
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await open(page, "/work/proving-ground", { reveal: false });
  await page.locator('footer nav[aria-label="Footer"] a', { hasText: /^Skills$/ }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/#skills$/);
  await sleep(1500);
  out.footerFromCase = await page.evaluate(() => ({
    url: location.pathname + location.hash,
    active: `${document.activeElement.tagName}#${document.activeElement.id}`,
    inSkills: !!document.activeElement.closest("#skills"),
  }));
  console.log("footer link from case study:", JSON.stringify(out.footerFromCase));
  // Same-page: home footer → Experience
  await page.locator('footer nav[aria-label="Footer"] a', { hasText: /^Experience$/ }).focus();
  await page.keyboard.press("Enter");
  await sleep(1500);
  out.footerSamePage = await page.evaluate(() => ({
    url: location.pathname + location.hash,
    active: `${document.activeElement.tagName} "${document.activeElement.textContent.trim().slice(0, 20)}"`,
    inExperience: !!document.activeElement.closest("#experience"),
    activeInFooter: !!document.activeElement.closest("footer"),
  }));
  console.log("footer link on home (same page):", JSON.stringify(out.footerSamePage));
  // "Back to top" (native #top) → next Tab
  await page.locator('footer a[href="#top"]').focus();
  await page.keyboard.press("Enter");
  await sleep(1500);
  await page.keyboard.press("Tab");
  await sleep(400);
  out.backToTopNextTab = await page.evaluate(() => document.activeElement.textContent.trim().slice(0, 30));
  console.log("Back to top → next Tab:", out.backToTopNextTab);
  await ctx.close();
}
save("spot-checks.json", out);
await browser.close();
