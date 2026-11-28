/**
 * Contact form validation, shared by the browser form and the API route.
 * Pure functions only: no server-only or browser-only imports.
 */

export const LIMITS = {
  name: { min: 2, max: 100 },
  email: { max: 254 },
  message: { min: 10, max: 5000 },
} as const;

/**
 * Hard cap on the contact request body. The largest valid payload is a 5,000 code point
 * message at up to 4 UTF-8 bytes each (20 KB) plus name, email and JSON framing.
 * tests/unit/contact-route.test.ts proves the largest valid payload fits.
 */
export const MAX_BODY_BYTES = 32 * 1024;

export type ContactField = "name" | "email" | "message";

export interface ContactInput {
  name: string;
  email: string;
  message: string;
}

export type FieldErrors = Partial<Record<ContactField, string>>;

export type ValidationResult =
  | { ok: true; data: ContactInput }
  | { ok: false; errors: FieldErrors };

/* All C0 and C1 control characters plus DEL. */
const CONTROL_ALL = /[\u0000-\u001F\u007F-\u009F]/g;
/* Control characters except tab (\u0009) and line feed (\u000A). */
const CONTROL_EXCEPT_TAB_LF = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;

/**
 * Practical address check: one "@", no whitespace or characters that are
 * invalid or dangerous in a mail header, and a dotted domain with a 2+ char TLD.
 */
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:".]+(\.[^\s@<>()[\]\\,;:".]+)*\.[^\s@<>()[\]\\,;:".]{2,}$/u;

/* Bidirectional embedding/override/isolate controls: never needed in plain text, used for spoofing. */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/g;
/* Invisible characters that can disguise a name: zero-width space, word joiner, BOM, soft hyphen, Hangul fillers.
   ZWNJ (U+200C) and ZWJ (U+200D) are kept: Persian and several Indic scripts need them for correct spelling. */
const INVISIBLE = /[\u200B\u2060\uFEFF\u00AD\u115F\u1160\u3164\uFFA0]/g;
/* Unicode tag characters (U+E0000-U+E007F): invisible, and used to smuggle hidden text. */
const TAGS = /[\u{E0000}-\u{E007F}]/gu;
/* A name needs at least two letters in any script. */
const LETTER = /\p{L}/gu;

/** Length in Unicode code points, so emoji and accented names count as users expect. */
export function charCount(value: string): number {
  return Array.from(value).length;
}

/** Single line: control characters (including CR/LF) become spaces, runs of whitespace collapse. */
export function normalizeName(value: string): string {
  return value
    .replace(BIDI_CONTROLS, "").replace(TAGS, "")
    .replace(INVISIBLE, "")
    .replace(CONTROL_ALL, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeEmail(value: string): string {
  return value.replace(BIDI_CONTROLS, "").replace(TAGS, "").replace(INVISIBLE, "").replace(CONTROL_ALL, "").trim();
}

/** Keeps line breaks and tabs, normalizes CRLF/CR to LF, drops other control characters. */
export function normalizeMessage(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(BIDI_CONTROLS, "").replace(TAGS, "").replace(CONTROL_EXCEPT_TAB_LF, "").trim();
}

export function normalizeField(field: ContactField, value: string): string {
  if (field === "name") return normalizeName(value);
  if (field === "email") return normalizeEmail(value);
  return normalizeMessage(value);
}

/** Normalize and validate one field. Returns an error message, or undefined when valid. */
export function validateField(field: ContactField, rawValue: string): string | undefined {
  const value = normalizeField(field, rawValue);
  const length = charCount(value);

  switch (field) {
    case "name":
      if (length === 0) return "Please enter your name.";
      if (length < LIMITS.name.min) return `Name must be at least ${LIMITS.name.min} characters.`;
      if (length > LIMITS.name.max) return `Name must be ${LIMITS.name.max} characters or fewer.`;
      if ((value.match(LETTER) ?? []).length < 2) return "Please enter your name using letters.";
      return undefined;
    case "email":
      if (length === 0) return "Please enter your email address.";
      if (length > LIMITS.email.max) return `Email must be ${LIMITS.email.max} characters or fewer.`;
      if (!EMAIL_PATTERN.test(value)) return "Please enter a valid email address.";
      return undefined;
    case "message":
      if (length === 0) return "Please write a message.";
      if (length < LIMITS.message.min) return `Message must be at least ${LIMITS.message.min} characters.`;
      if (length > LIMITS.message.max) {
        return `Message must be ${LIMITS.message.max.toLocaleString("en-US")} characters or fewer.`;
      }
      return undefined;
  }
}

const FIELDS: ContactField[] = ["name", "email", "message"];

/**
 * Validate an untrusted payload (for example, parsed JSON). Non-string values are
 * treated as missing. On success, returns the normalized values.
 */
export function validateContact(input: unknown): ValidationResult {
  const record = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const errors: FieldErrors = {};
  const data: ContactInput = { name: "", email: "", message: "" };

  for (const field of FIELDS) {
    const raw = typeof record[field] === "string" ? (record[field] as string) : "";
    const error = validateField(field, raw);
    if (error) errors[field] = error;
    else data[field] = normalizeField(field, raw);
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}
