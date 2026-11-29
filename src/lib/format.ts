/**
 * Date helpers for content dates. Content uses ISO months ("2026-07"), bare years ("2026"),
 * or ranges of those joined by a spaced en dash ("2022 – 2026").
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

const ISO_MONTH = /^(\d{4})-(\d{2})$/;
const MACHINE_DATE = /^\d{4}(-\d{2})?$/;

/** True for values that are valid in a <time dateTime> attribute ("2026" or "2026-07"). */
export function isMachineDate(value: string): boolean {
  const m = ISO_MONTH.exec(value);
  if (m) {
    const month = Number(m[2]);
    return month >= 1 && month <= 12;
  }
  return MACHINE_DATE.test(value);
}

/** "2026-07" → "Jul 2026". Bare years and anything unrecognized pass through unchanged. */
export function formatMonth(value: string): string {
  const m = ISO_MONTH.exec(value);
  if (!m) return value;
  const index = Number(m[2]) - 1;
  if (index < 0 || index > 11) return value;
  return `${MONTHS[index]} ${m[1]}`;
}

/** Splits "2022 – 2026" (en dash, em dash or hyphen with spaces) into its parts. */
export function splitRange(value: string): string[] {
  return value
    .split(/\s+[–—-]\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function monthIndex(value: string): number | null {
  const m = ISO_MONTH.exec(value);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return Number(m[1]) * 12 + (month - 1);
}

/** Inclusive month count: 2026-01 → 2026-06 is 6. Null if either value isn't an ISO month or end precedes start. */
export function monthsInclusive(start: string, end: string): number | null {
  const a = monthIndex(start);
  const b = monthIndex(end);
  if (a === null || b === null || b < a) return null;
  return b - a + 1;
}

/** 6 → "6 mos", 1 → "1 mo", 14 → "1 yr 2 mos", 12 → "1 yr". */
export function formatDuration(months: number): string {
  if (!Number.isFinite(months) || months < 1) return "";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years) parts.push(`${years} yr${years > 1 ? "s" : ""}`);
  if (rest) parts.push(`${rest} mo${rest > 1 ? "s" : ""}`);
  return parts.join(" ");
}

/** ISO month for a date in UTC, e.g. "2026-11". */
export function toIsoMonth(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** "Available now" once `nowIsoMonth` reaches `fromIsoMonth`; otherwise the short start month ("Dec 2026"). */
export function availabilityStart(fromIsoMonth: string, nowIsoMonth: string): { now: true } | { now: false; month: string } {
  return nowIsoMonth >= fromIsoMonth ? { now: true } : { now: false, month: formatMonth(fromIsoMonth) };
}

/** Duration label for a role. Current roles (end null) are measured to `nowIsoMonth`. */
export function roleDuration(start: string, end: string | null, nowIsoMonth: string): string {
  const months = monthsInclusive(start, end ?? nowIsoMonth);
  return months === null ? "" : formatDuration(months);
}
