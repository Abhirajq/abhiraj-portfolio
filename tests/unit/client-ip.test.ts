import { describe, expect, it } from "vitest";
import { ipKey, rateLimitKey } from "@/lib/contact/client-ip";

const headers = (init: Record<string, string>) => new Headers(init);

describe("rate-limit key", () => {
  it("uses the first x-forwarded-for hop, then x-real-ip", () => {
    expect(rateLimitKey(headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(rateLimitKey(headers({ "x-forwarded-for": "not-an-ip", "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(rateLimitKey(headers({}))).toBe("unknown");
  });

  it("groups IPv6 clients by /64 so rotating within a prefix doesn't reset the limit", () => {
    expect(ipKey("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(ipKey("2001:db8:1:2:bbbb:cccc:dddd:eeee")).toBe("2001:db8:1:2::/64");
    expect(ipKey("2001:0DB8:0001:0002::")).toBe("2001:db8:1:2::/64");
    expect(ipKey("::1")).toBe("0:0:0:0::/64");
    expect(ipKey("64:ff9b::192.0.2.33")).toBe("64:ff9b:0:0::/64");
  });

  it("treats IPv4-mapped IPv6 as IPv4", () => {
    expect(ipKey("::ffff:203.0.113.9")).toBe("203.0.113.9");
  });

  it("rejects zone ids, oversized and malformed values", () => {
    expect(ipKey("fe80::1%eth0")).toBeNull();
    expect(ipKey(`fe80::1%${"a".repeat(14_000)}`)).toBeNull();
    expect(ipKey("1".repeat(46))).toBeNull();
    expect(ipKey("999.1.1.1")).toBeNull();
    expect(ipKey("")).toBeNull();
  });
});
