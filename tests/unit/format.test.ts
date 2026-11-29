import { describe, expect, it } from "vitest";
import {
  availabilityStart,
  formatDuration,
  formatMonth,
  isMachineDate,
  monthsInclusive,
  roleDuration,
  splitRange,
  toIsoMonth,
} from "@/lib/format";
import { recognition, roles, timeline } from "@/content";

describe("date formatting", () => {
  it("formats ISO months and passes other values through", () => {
    expect(formatMonth("2026-07")).toBe("Jul 2026");
    expect(formatMonth("2026-01")).toBe("Jan 2026");
    expect(formatMonth("2026-12")).toBe("Dec 2026");
    expect(formatMonth("2026")).toBe("2026");
    expect(formatMonth("2026-13")).toBe("2026-13");
    expect(formatMonth("2026-00")).toBe("2026-00");
  });

  it("recognizes values valid for <time dateTime>", () => {
    expect(isMachineDate("2026")).toBe(true);
    expect(isMachineDate("2026-07")).toBe(true);
    expect(isMachineDate("2026-13")).toBe(false);
    expect(isMachineDate("July 2026")).toBe(false);
  });

  it("counts months inclusively and rejects reversed or malformed ranges", () => {
    expect(monthsInclusive("2026-01", "2026-06")).toBe(6);
    expect(monthsInclusive("2026-07", "2026-07")).toBe(1);
    expect(monthsInclusive("2025-11", "2026-02")).toBe(4);
    expect(monthsInclusive("2026-07", "2026-06")).toBeNull();
    expect(monthsInclusive("2026", "2026-06")).toBeNull();
  });

  it("labels durations", () => {
    expect(formatDuration(1)).toBe("1 mo");
    expect(formatDuration(6)).toBe("6 mos");
    expect(formatDuration(12)).toBe("1 yr");
    expect(formatDuration(14)).toBe("1 yr 2 mos");
    expect(formatDuration(25)).toBe("2 yrs 1 mo");
    expect(formatDuration(0)).toBe("");
    expect(formatDuration(Number.NaN)).toBe("");
  });

  it("measures current roles to the given month", () => {
    expect(roleDuration("2026-07", null, "2026-11")).toBe("5 mos");
    expect(roleDuration("2026-01", "2026-06", "2030-01")).toBe("6 mos");
  });

  it("uses UTC for the current month so the label doesn't depend on the server time zone", () => {
    expect(toIsoMonth(new Date(Date.UTC(2026, 10, 30, 23, 59)))).toBe("2026-11");
    expect(toIsoMonth(new Date(Date.UTC(2027, 0, 1, 0, 0)))).toBe("2027-01");
  });

  it("splits spaced ranges only", () => {
    expect(splitRange("2022 – 2026")).toEqual(["2022", "2026"]);
    expect(splitRange("2022 - 2026")).toEqual(["2022", "2026"]);
    expect(splitRange("2026-07")).toEqual(["2026-07"]);
  });

  it("every content date renders as a valid machine date", () => {
    const dates = [
      ...roles.flatMap((r) => [r.start, ...(r.end ? [r.end] : [])]),
      ...timeline.map((t) => t.date),
      ...recognition.flatMap((r) => splitRange(r.date)),
    ];
    for (const d of dates) expect(isMachineDate(d), d).toBe(true);
  });
});

describe("availabilityStart", () => {
  it("shows the start month until it arrives, then 'now'", () => {
    expect(availabilityStart("2026-12", "2026-11")).toEqual({ now: false, month: "Dec 2026" });
    expect(availabilityStart("2026-12", "2026-12")).toEqual({ now: true });
    expect(availabilityStart("2026-12", "2027-03")).toEqual({ now: true });
    expect(availabilityStart("2027-01", "2026-12")).toEqual({ now: false, month: "Jan 2027" });
  });
});
