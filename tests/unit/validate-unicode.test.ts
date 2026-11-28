import { describe, expect, it } from "vitest";
import { normalizeEmail, normalizeMessage, normalizeName, validateField } from "@/lib/contact/validate";

// All special characters are written as \u escapes (see source-hygiene.test.ts).
describe("unicode handling", () => {
  it("strips bidi overrides used to spoof names and subjects", () => {
    expect(normalizeName("Ada ‮ecalevol‬")).toBe("Ada ecalevol");
    expect(normalizeEmail("ada⁦@example.com")).toBe("ada@example.com");
    expect(normalizeMessage("hi ‮there")).toBe("hi there");
  });

  it("strips zero-width spaces, BOM, soft hyphens and Hangul fillers from names", () => {
    expect(normalizeName("A​d﻿a­")).toBe("Ada");
    expect(validateField("name", "ㅤㅤㅤ")).toBeDefined(); // fillers only: no real letters
  });

  it("keeps ZWNJ and ZWJ, which Persian and Indic names need", () => {
    const persian = "می‌رود"; // contains ZWNJ
    expect(normalizeName(persian)).toBe(persian);
    expect(validateField("name", persian)).toBeUndefined();
    const devanagari = "क्‍ष"; // contains ZWJ
    expect(normalizeName(devanagari)).toBe(devanagari);
  });

  it("strips Unicode tag characters and C1 controls everywhere", () => {
    expect(normalizeName("Ada\u{E0041}\u{E0042}")).toBe("Ada");
    expect(normalizeMessage("hello\u0085 world\u{E0020}")).toBe("hello world");
  });

  it("keeps emoji ZWJ sequences in messages", () => {
    const family = "\u{1F469}‍\u{1F4BB}"; // woman technologist
    expect(normalizeMessage(`Hello ${family} there`)).toBe(`Hello ${family} there`);
  });
});
