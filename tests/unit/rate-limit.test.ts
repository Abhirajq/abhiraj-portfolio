import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/contact/rate-limit";

function clock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("createRateLimiter", () => {
  it("allows up to the limit, then blocks with a retry hint", () => {
    const c = clock(1_000);
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, now: c.now });
    expect(limiter.check("ip").remaining).toBe(2);
    expect(limiter.check("ip").remaining).toBe(1);
    expect(limiter.check("ip")).toEqual({ allowed: true, remaining: 0, retryAfterMs: 0 });
    const blocked = limiter.check("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(60_000);
  });

  it("slides: each request expires a full window after it was made", () => {
    const c = clock(0);
    const limiter = createRateLimiter({ limit: 2, windowMs: 10_000, now: c.now });
    limiter.check("ip"); // t=0
    c.advance(4_000);
    limiter.check("ip"); // t=4000
    c.advance(1_000);
    expect(limiter.check("ip").allowed).toBe(false); // t=5000, both still in window
    expect(limiter.check("ip").retryAfterMs).toBe(5_000); // first expires at 10000

    c.advance(5_001); // t=10001: the t=0 request has left the window
    expect(limiter.check("ip").allowed).toBe(true);
    expect(limiter.check("ip").allowed).toBe(false); // t=4000 and t=10001 are in window

    c.advance(4_000); // t=14001: t=4000 left
    expect(limiter.check("ip").allowed).toBe(true);
  });

  it("does not let blocked attempts extend the window", () => {
    const c = clock(0);
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000, now: c.now });
    limiter.check("ip");
    for (let i = 0; i < 10; i++) {
      c.advance(50);
      expect(limiter.check("ip").allowed).toBe(false);
    }
    c.advance(1_000);
    expect(limiter.check("ip").allowed).toBe(true);
  });

  it("tracks keys independently", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000, now: () => 0 });
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("b").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
  });

  it("bounds memory with maxKeys", () => {
    const c = clock(0);
    const limiter = createRateLimiter({ limit: 5, windowMs: 1_000, now: c.now, maxKeys: 100 });
    for (let i = 0; i < 1_000; i++) limiter.check(`ip-${i}`);
    expect(limiter.size()).toBeLessThanOrEqual(100);
  });

  it("reset clears all state", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000, now: () => 0 });
    limiter.check("a");
    limiter.reset();
    expect(limiter.size()).toBe(0);
    expect(limiter.check("a").allowed).toBe(true);
  });
});
