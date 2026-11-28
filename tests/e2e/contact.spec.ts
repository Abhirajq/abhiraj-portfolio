import type { Page, Route } from "@playwright/test";
import { profile } from "./content-snapshot";
import { test, expect, waitForHydration } from "./helpers";

type Responder = (route: Route) => Promise<void>;
interface Call {
  method: string;
  contentType: string;
  raw: string;
}

/**
 * Every test gets /api/contact intercepted. The default responder fails loudly (599), so
 * nothing in this file can reach the real, rate-limited endpoint by accident.
 */
const it = test.extend<{ api: { calls: Call[]; respond: (fn: Responder) => void } }>({
  api: async ({ page }, use) => {
    const calls: Call[] = [];
    let responder: Responder = (route) => route.fulfill({ status: 599, contentType: "text/plain", body: "unmocked" });
    await page.route("**/api/contact", async (route) => {
      const req = route.request();
      calls.push({ method: req.method(), contentType: req.headers()["content-type"] ?? "", raw: req.postData() ?? "" });
      await responder(route);
    });
    await use({ calls, respond: (fn) => (responder = fn) });
  },
});

const json = (status: number, body: unknown, delayMs = 0): Responder => async (route) => {
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
};

const input = (page: Page, field: "name" | "email" | "message") =>
  page.locator(`form.contact-form [name="${field}"]`);
const submit = (page: Page) => page.getByRole("button", { name: /Send message|Sending/ });
const statusRegion = (page: Page) => page.locator("form.contact-form [role=status]");

async function errorOf(page: Page, field: "name" | "email" | "message") {
  const id = await input(page, field).getAttribute("id");
  return page.locator(`[id="${id}-error"]`);
}

async function fillValid(page: Page, overrides: Partial<Record<"name" | "email" | "message", string>> = {}) {
  await input(page, "name").fill(overrides.name ?? "Ada Lovelace");
  await input(page, "email").fill(overrides.email ?? "ada@example.com");
  await input(page, "message").fill(overrides.message ?? "Hello from the QA suite. This is a test message.");
}

it.describe("contact form", () => {
  it.beforeEach(async ({ page, api }) => {
    void api; // installs the route before navigation
    await page.goto("/#contact");
    await waitForHydration(page, "form.contact-form");
  });

  it("fields have accessible names and length limits", async ({ page }) => {
    await expect(input(page, "name")).toHaveAccessibleName("Name");
    await expect(input(page, "email")).toHaveAccessibleName("Email");
    await expect(input(page, "message")).toHaveAccessibleName("Message");
    // e00376c: maxlength is 2x the code-point limit (UTF-16 headroom for emoji); limits are validated in code points.
    await expect(input(page, "name")).toHaveAttribute("maxlength", "200");
    await expect(input(page, "email")).toHaveAttribute("maxlength", "254");
    await expect(input(page, "message")).toHaveAttribute("maxlength", "10000");
    await expect(submit(page)).toBeEnabled();
    await expect(input(page, "email")).toHaveAttribute("type", "email");
  });

  it("empty submit: three errors, Name focused, nothing sent", async ({ page, api }) => {
    await submit(page).click();
    await expect(await errorOf(page, "name")).toContainText("Please enter your name.");
    await expect(await errorOf(page, "email")).toContainText("Please enter your email address.");
    await expect(await errorOf(page, "message")).toContainText("Please write a message.");
    await expect(input(page, "name")).toBeFocused();
    for (const f of ["name", "email", "message"] as const) {
      await expect(input(page, f)).toHaveAttribute("aria-invalid", "true");
      const errId = (await (await errorOf(page, f)).getAttribute("id"))!;
      expect((await input(page, f).getAttribute("aria-describedby"))!.split(" ")).toContain(errId);
    }
    expect(api.calls).toHaveLength(0);
  });

  it("invalid emails are rejected and focus moves to Email", async ({ page, api }) => {
    test.setTimeout(90_000); // 7 submit cycles; WebKit needs ~35-50 s under full parallel load
    for (const bad of ["not-an-email", "ada@", "ada@example", "ada@example.c", "a da@example.com", "ada@exa mple.com", "<ada@example.com>"]) {
      await fillValid(page, { email: bad });
      await submit(page).click();
      await expect(await errorOf(page, "email"), bad).toContainText("Please enter a valid email address.");
      await expect(input(page, "email")).toBeFocused();
      await expect(await errorOf(page, "name")).toHaveText("");
    }
    expect(api.calls).toHaveLength(0);
  });

  it("whitespace-only and too-short values are rejected", async ({ page, api }) => {
    await fillValid(page, { name: "   ", message: "too short" });
    await submit(page).click();
    await expect(await errorOf(page, "name")).toContainText("Please enter your name.");
    await expect(await errorOf(page, "message")).toContainText("Message must be at least 10 characters.");
    await expect(input(page, "name")).toBeFocused();

    await input(page, "name").fill("A");
    await submit(page).click();
    await expect(await errorOf(page, "name")).toContainText("Name must be at least 2 characters.");

    await input(page, "name").fill("Ada");
    await input(page, "message").fill("          x          ");
    await submit(page).click();
    await expect(await errorOf(page, "message")).toContainText("Message must be at least 10 characters.");
    await expect(input(page, "message")).toBeFocused();
    expect(api.calls).toHaveLength(0);
  });

  it("errors appear on blur and clear while typing", async ({ page }) => {
    await input(page, "name").focus();
    await input(page, "email").focus();
    await expect(await errorOf(page, "name")).toContainText("Please enter your name.");
    await input(page, "name").fill("Ad");
    await expect(await errorOf(page, "name")).toHaveText("");
    await expect(input(page, "name")).not.toHaveAttribute("aria-invalid", "true");
  });

  it("over-limit name/message are rejected in code points; exactly-at-limit values are accepted", async ({ page, api }) => {
    api.respond(json(200, { ok: true }));
    await input(page, "name").fill("N".repeat(150));
    await input(page, "email").fill(`${"e".repeat(300)}@example.com`);
    expect((await input(page, "email").inputValue()).length).toBeLessThanOrEqual(254);
    await input(page, "message").fill("m".repeat(5001));
    await expect(page.locator("form.contact-form").getByText(/5,001 \/ 5,000/)).toBeVisible();
    await input(page, "email").fill("ada@example.com");
    await submit(page).click();
    await expect(await errorOf(page, "name")).toContainText("Name must be 100 characters or fewer.");
    await expect(await errorOf(page, "message")).toContainText("Message must be 5,000 characters or fewer.");
    await expect(input(page, "name")).toBeFocused();
    expect(api.calls).toHaveLength(0);

    // maxlength itself caps at 2x: 12,000 typed units become 10,000.
    await input(page, "message").fill("m".repeat(12000));
    expect((await input(page, "message").inputValue()).length).toBe(10000);

    await input(page, "name").fill("N".repeat(100));
    await input(page, "message").fill("m".repeat(5000));
    await expect(page.locator("form.contact-form").getByText(/5,000 \/ 5,000/)).toBeVisible();
    await submit(page).click();
    await expect(page.getByText("Thanks. Your message is on its way.")).toBeVisible();
    expect(api.calls).toHaveLength(1);
    const body = JSON.parse(api.calls[0].raw);
    expect(body.name).toHaveLength(100);
    expect(body.message).toHaveLength(5000);
  });

  it("the 5,000-character limit counts emoji the way the counter does", async ({ page }) => {
    // validate.ts counts code points ("so emoji count as users expect"); maxlength counts UTF-16 units.
    await input(page, "message").fill("😀".repeat(6000));
    const codePoints = await input(page, "message").evaluate((el: HTMLTextAreaElement) => Array.from(el.value).length);
    const counter = page.locator("form.contact-form").getByText(/[\d,]+ \/ 5,000/);
    await expect(counter).toContainText(`${codePoints.toLocaleString("en-US")} / 5,000`);
    expect(codePoints, "a visitor should be able to reach the advertised 5,000-character limit").toBe(5000);
  });

  it("200: success panel takes focus, payload is well-formed, Send another resets", async ({ page, api }) => {
    api.respond(json(200, { ok: true }));
    await fillValid(page);
    await submit(page).click();
    const success = page.getByRole("status").filter({ hasText: "Thanks. Your message is on its way." });
    await expect(success).toBeVisible();
    await expect(success).toBeFocused();

    expect(api.calls).toHaveLength(1);
    expect(api.calls[0].method).toBe("POST");
    expect(api.calls[0].contentType).toContain("application/json");
    const body = JSON.parse(api.calls[0].raw);
    expect(body).toMatchObject({ name: "Ada Lovelace", email: "ada@example.com", website: "" });
    expect(typeof body.elapsedMs).toBe("number");
    expect(body.elapsedMs).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Send another" }).click();
    await expect(input(page, "name")).toBeFocused();
    await expect(input(page, "name")).toHaveValue("");
    await expect(input(page, "message")).toHaveValue("");
    await expect(await errorOf(page, "name")).toHaveText("");
  });

  it("double click and repeated Enter send exactly one request", async ({ page, api }) => {
    api.respond(json(200, { ok: true }, 1200));
    await fillValid(page);
    await submit(page).dblclick();
    await expect(submit(page)).toBeDisabled();
    await expect(submit(page)).toHaveText(/Sending/);
    await expect(page.getByText("Thanks. Your message is on its way.")).toBeVisible();
    expect(api.calls).toHaveLength(1);

    await page.getByRole("button", { name: "Send another" }).click();
    await fillValid(page);
    await input(page, "name").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Thanks. Your message is on its way.")).toBeVisible();
    expect(api.calls).toHaveLength(2);
  });

  it("422: server field errors are shown and focused, input is kept", async ({ page, api }) => {
    api.respond(json(422, { error: "validation", fields: { email: "Please enter a valid email address." } }));
    await fillValid(page);
    await submit(page).click();
    await expect(await errorOf(page, "email")).toContainText("Please enter a valid email address.");
    await expect(input(page, "email")).toBeFocused();
    await expect(input(page, "email")).toHaveAttribute("aria-invalid", "true");
    await expect(input(page, "message")).not.toHaveValue("");
    await expect(submit(page)).toBeEnabled();
  });

  it("429: rate-limit message with an email link, input kept", async ({ page, api }) => {
    api.respond(json(429, { error: "rate_limited" }));
    await fillValid(page);
    await submit(page).click();
    await expect(statusRegion(page)).toContainText("Too many messages from your connection");
    await expect(statusRegion(page).getByRole("link", { name: profile.email })).toHaveAttribute("href", `mailto:${profile.email}`);
    await expect(input(page, "message")).toHaveValue(/Hello from the QA suite/);
    await expect(submit(page)).toBeEnabled();
  });

  for (const [label, responder] of [
    ["503 unavailable", json(503, { error: "unavailable" })],
    ["502 send_failed", json(502, { error: "send_failed" })],
    ["500 with an HTML body", (route: Route) => route.fulfill({ status: 500, contentType: "text/html", body: "<h1>oops</h1>" })],
    ["network failure", (route: Route) => route.abort("internetdisconnected")],
  ] as const) {
    it(`${label}: shows the email fallback and keeps the message`, async ({ page, api }) => {
      api.respond(responder as Responder);
      await fillValid(page);
      await submit(page).click();
      await expect(statusRegion(page)).toContainText("The form is unavailable right now. Email me at");
      const mail = statusRegion(page).getByRole("link", { name: profile.email });
      await expect(mail).toHaveAttribute("href", `mailto:${profile.email}`);
      await expect(input(page, "message")).toHaveValue(/Hello from the QA suite/);
      await expect(submit(page)).toBeEnabled();
      // A retry that succeeds clears the error.
      api.respond(json(200, { ok: true }));
      await submit(page).click();
      await expect(page.getByText("Thanks. Your message is on its way.")).toBeVisible();
    });
  }

  it("honeypot exists, is off-screen, hidden from AT and not focusable", async ({ page, api }) => {
    // e00376c renamed the honeypot to "website" (address autofill fills "company", not URL fields).
    await expect(page.locator('form.contact-form input[name="company"]')).toHaveCount(0);
    const hp = page.locator('form.contact-form input[name="website"]');
    await expect(hp).toHaveCount(1);
    await expect(hp).toHaveAttribute("tabindex", "-1");
    expect(await hp.evaluate((el) => !!el.closest("[aria-hidden='true']"))).toBe(true);
    const box = await hp.boundingBox();
    expect(box === null || box.x + box.width <= 0).toBe(true);
    await expect(page.getByRole("textbox", { name: "Website" })).toHaveCount(0);
    expect(await hp.getAttribute("autocomplete")).toBe("off");

    await input(page, "message").focus();
    await page.keyboard.press("Tab");
    await expect(submit(page)).toBeFocused();

    // A bot filling it is still sent through (the server drops it silently).
    api.respond(json(200, { ok: true }));
    await hp.evaluate((el: HTMLInputElement) => (el.value = "ACME"));
    await fillValid(page);
    await submit(page).click();
    await expect(page.getByText("Thanks. Your message is on its way.")).toBeVisible();
    expect(JSON.parse(api.calls[0].raw).website).toBe("ACME");
  });

  it("copy-email button copies the address or selects it as a fallback", async ({ page, context, browserName }) => {
    if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const button = page.getByRole("button", { name: /Copy email address/ });
    await button.click();
    const copied = page.getByRole("button", { name: /Copied email address/ });
    const outcome = await Promise.race([
      copied.waitFor({ timeout: 3_000 }).then(() => "copied"),
      page
        .waitForFunction((email) => window.getSelection()?.toString() === email, profile.email, { timeout: 3_000 })
        .then(() => "selected"),
    ]).catch(() => "neither");
    expect(outcome).not.toBe("neither");
    test.info().annotations.push({ type: "copy-outcome", description: `${browserName}: ${outcome}` });
    if (browserName === "chromium") {
      expect(outcome).toBe("copied");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.email);
    }
    await expect(page.getByRole("button", { name: /^Copy email address/ })).toBeVisible({ timeout: 5_000 });
  });
});

it("before hydration the submit button is disabled, then it enables", async ({ page, api }) => {
  void api;
  // Hold back the JS chunks for 2 s so the server-rendered form is visible before hydration.
  await page.route("**/_next/static/chunks/**/*.js", async (route) => {
    await new Promise((r) => setTimeout(r, 2000));
    await route.fallback();
  });
  await page.goto("/#contact", { waitUntil: "domcontentloaded" });
  await expect(submit(page)).toBeDisabled();
  await waitForHydration(page, "form.contact-form");
  await expect(submit(page)).toBeEnabled();
});

it.describe("contact form without JavaScript", () => {
  it.use({ javaScriptEnabled: false });

  it("shows the noscript email fallback", async ({ page }) => {
    await page.goto("/#contact");
    // Playwright's text engine skips <noscript>, so locate the rendered paragraph by CSS.
    const note = page.locator("form.contact-form noscript > p");
    await expect(note).toBeVisible();
    await expect(note).toContainText("The form needs JavaScript.");
    await expect(note.locator("a")).toHaveAttribute("href", `mailto:${profile.email}`);
  });

  it("a native submit is impossible: the button is disabled and Enter does nothing", async ({ page, api }) => {
    const posts: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "POST") posts.push(r.url());
    });
    await page.goto("/#contact");
    const url = page.url();
    await fillValid(page);
    await expect(submit(page)).toBeDisabled();
    await input(page, "name").focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(800);
    expect(posts, "no form post may be sent without JS").toEqual([]);
    expect(api.calls).toHaveLength(0);
    expect(page.url()).toBe(url);
    await expect(input(page, "message")).toHaveValue(/Hello from the QA suite/);
  });
});

/** Opt-in: one real call to the live endpoint (rate-limited; RESEND_API_KEY is not configured locally). */
test("REAL endpoint: a valid submission shows the email fallback (expects 503)", async ({ page }, testInfo) => {
  test.skip(process.env.QA_REAL_CONTACT !== "1" || testInfo.project.name !== "chromium", "Set QA_REAL_CONTACT=1; runs in chromium only.");
  await page.goto("/#contact");
  await waitForHydration(page, "form.contact-form");
  await fillValid(page);
  await page.waitForTimeout(3_500); // the server silently drops submissions faster than 3 s
  const [res] = await Promise.all([page.waitForResponse("**/api/contact"), submit(page).click()]);
  testInfo.annotations.push({ type: "real-status", description: String(res.status()) });
  console.log(`[REAL /api/contact] status ${res.status()}`);
  expect([503, 429]).toContain(res.status());
  const expected = res.status() === 503 ? "The form is unavailable right now. Email me at" : "Too many messages from your connection";
  await expect(statusRegion(page)).toContainText(expected);
  await expect(statusRegion(page).getByRole("link", { name: profile.email })).toHaveAttribute("href", `mailto:${profile.email}`);
});
