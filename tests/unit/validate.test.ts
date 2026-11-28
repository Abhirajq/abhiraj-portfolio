import { describe, expect, it } from "vitest";
import {
  LIMITS,
  charCount,
  normalizeMessage,
  normalizeName,
  validateContact,
  validateField,
} from "@/lib/contact/validate";

const valid = { name: "Ada Lovelace", email: "ada@example.com", message: "Hello, this is a real message." };

describe("validateContact", () => {
  it("accepts a valid payload and returns normalized data", () => {
    const result = validateContact({ ...valid, name: "  Ada   Lovelace  ", email: " ada@example.com " });
    expect(result).toEqual({ ok: true, data: { ...valid, name: "Ada Lovelace", email: "ada@example.com" } });
  });

  it("rejects non-object input with an error for every field", () => {
    for (const input of [null, undefined, "text", 42, []]) {
      const result = validateContact(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["email", "message", "name"]);
    }
  });

  it("treats non-string fields as missing", () => {
    const result = validateContact({ name: 123, email: ["a@b.co"], message: { text: "hi there friend" } });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toMatch(/enter your name/);
      expect(result.errors.email).toMatch(/enter your email/);
      expect(result.errors.message).toMatch(/write a message/);
    }
  });

  it("ignores unknown extra fields", () => {
    expect(validateContact({ ...valid, admin: true, company: "x" }).ok).toBe(true);
  });
});

describe("name", () => {
  it("enforces min and max length in code points", () => {
    expect(validateField("name", "A")).toMatch(/at least 2/);
    expect(validateField("name", "Al")).toBeUndefined();
    expect(validateField("name", "a".repeat(LIMITS.name.max))).toBeUndefined();
    expect(validateField("name", "a".repeat(LIMITS.name.max + 1))).toMatch(/100 characters or fewer/);
  });

  it("accepts unicode names and counts emoji as one character", () => {
    expect(validateField("name", "अभिराज गोविंद")).toBeUndefined();
    expect(validateField("name", "José Ñúñez")).toBeUndefined();
    expect(charCount("👩🏽")).toBe(2); // two code points: base emoji + skin tone modifier
    expect(validateField("name", "Ada 😀")).toBeUndefined();
    expect(validateField("name", "😀".repeat(100))).toMatch(/letters/); // no letters at all
  });

  it("is whitespace-only invalid", () => {
    expect(validateField("name", "     ")).toMatch(/enter your name/);
  });

  it("strips CR/LF and other control characters so the name stays on one line", () => {
    expect(normalizeName("Eve\r\nBcc: victim@example.com")).toBe("Eve Bcc: victim@example.com");
    expect(normalizeName("A\u0000B\u0007C\tD")).toBe("A B C D");
    const result = validateContact({ ...valid, name: "Mallory\r\nX-Injected: 1" });
    expect(result.ok && result.data.name).toBe("Mallory X-Injected: 1");
  });
});

describe("email", () => {
  it.each(["ada@example.com", "first.last+tag@sub.example.co.uk", "x@y.io", "üser@exämple.de"])("accepts %s", (email) => {
    expect(validateField("email", email)).toBeUndefined();
  });

  it.each([
    "plainaddress",
    "@example.com",
    "ada@",
    "ada@example",
    "ada@.com",
    "ada@example..com",
    "ada example@example.com",
    "ada@exa mple.com",
    "a<b>@example.com",
    "ada@example.c",
    "ada@@example.com",
  ])("rejects %s", (email) => {
    expect(validateField("email", email)).toMatch(/valid email/);
  });

  it("rejects header injection attempts", () => {
    expect(validateField("email", "ada@example.com\r\nBcc: x@y.com")).toBeDefined();
  });

  it("enforces the 254 character limit", () => {
    const long = `${"a".repeat(64)}@${"b".repeat(185)}.com`; // 254 chars
    expect(long.length).toBe(254);
    expect(validateField("email", long)).toBeUndefined();
    expect(validateField("email", `a${long}`)).toMatch(/254 characters or fewer/);
  });

  it("reports an empty email as missing", () => {
    expect(validateField("email", "   ")).toMatch(/enter your email/);
  });
});

describe("message", () => {
  it("enforces min and max length after trimming", () => {
    expect(validateField("message", "   short   ")).toMatch(/at least 10/);
    expect(validateField("message", "0123456789")).toBeUndefined();
    expect(validateField("message", "m".repeat(LIMITS.message.max))).toBeUndefined();
    expect(validateField("message", "m".repeat(LIMITS.message.max + 1))).toMatch(/5,000 characters or fewer/);
  });

  it("keeps line breaks and tabs, normalizes CRLF, drops other control characters", () => {
    expect(normalizeMessage("line one\r\nline two\rline three\tend\u0000\u001b")).toBe(
      "line one\nline two\nline three\tend",
    );
  });
});
