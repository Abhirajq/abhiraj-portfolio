import { describe, expect, it } from "vitest";
import { DEFAULT_FROM, buildEmail, getMailConfig, sanitizeHeaderText } from "@/lib/contact/send";
import { profile } from "@/content";

describe("getMailConfig", () => {
  it("returns null without an API key", () => {
    expect(getMailConfig({})).toBeNull();
    expect(getMailConfig({ RESEND_API_KEY: "   " })).toBeNull();
  });

  it("falls back to the profile email and the default sender", () => {
    expect(getMailConfig({ RESEND_API_KEY: "k" })).toEqual({ apiKey: "k", to: profile.email, from: DEFAULT_FROM });
  });
});

describe("buildEmail", () => {
  const config = { apiKey: "k", to: "owner@example.com", from: "Site <site@example.com>" };

  it("never uses the visitor as sender and sends plain text only", () => {
    const email = buildEmail({ name: "Eve", email: "eve@example.com", message: "<b>hi</b> there" }, config);
    expect(email.from).toBe(config.from);
    expect(email.reply_to).toBe("eve@example.com");
    expect(email.text).toContain("<b>hi</b> there");
    expect(Object.keys(email).sort()).toEqual(["from", "reply_to", "subject", "text", "to"]);
  });

  it("sanitizes line breaks, line separators and control characters in the subject", () => {
    const ls = String.fromCharCode(0x2028);
    const ps = String.fromCharCode(0x2029);
    const nul = String.fromCharCode(0);
    expect(sanitizeHeaderText(`a\r\nb${ls}c${nul}d${ps}e`)).toBe("a b c d e");
  });

  it("caps the subject length", () => {
    expect(Array.from(sanitizeHeaderText("x".repeat(500))).length).toBe(80);
  });
});
