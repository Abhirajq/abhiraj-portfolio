/**
 * In-memory sliding-window rate limiter.
 *
 * Best effort only: on serverless platforms each instance has its own memory and
 * instances are recycled, so the limit holds per warm instance rather than globally.
 * See docs/SECURITY.md for the trade-off and how to swap in a shared store.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Milliseconds until the oldest counted request leaves the window (0 when allowed). */
  retryAfterMs: number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  reset(): void;
  /** Number of keys currently tracked (for tests and diagnostics). */
  size(): number;
}

export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  /** Injectable clock for tests. */
  now?: () => number;
  /** Upper bound on tracked keys, so memory can't grow without limit. */
  maxKeys?: number;
}

export function createRateLimiter({
  limit,
  windowMs,
  now = Date.now,
  maxKeys = 5000,
}: RateLimiterOptions): RateLimiter {
  const hits = new Map<string, number[]>();

  const prune = (cutoff: number) => {
    for (const [key, stamps] of hits) {
      if (stamps.length === 0 || stamps[stamps.length - 1] <= cutoff) hits.delete(key);
    }
    // Still over budget: drop the oldest-inserted keys first (Map preserves insertion order).
    while (hits.size > maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
  };

  return {
    check(key: string): RateLimitResult {
      const t = now();
      const cutoff = t - windowMs;
      const recent = (hits.get(key) ?? []).filter((stamp) => stamp > cutoff);

      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, remaining: 0, retryAfterMs: Math.max(0, recent[0] + windowMs - t) };
      }

      recent.push(t);
      hits.delete(key); // re-insert so insertion order tracks recency
      hits.set(key, recent);
      if (hits.size > maxKeys) prune(cutoff);

      return { allowed: true, remaining: limit - recent.length, retryAfterMs: 0 };
    },
    reset() {
      hits.clear();
    },
    size() {
      return hits.size;
    },
  };
}
