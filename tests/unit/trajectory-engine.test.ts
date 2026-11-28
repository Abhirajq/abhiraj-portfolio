import { describe, expect, it } from "vitest";
import { createRun, mulberry32, segDist2 } from "@/components/viz/trajectory/engine";

const sizes: [number, number, number][] = [
  [40, 24, 24], // desktop lattice
  [18, 20, 14], // phone lattice
  [6, 6, 5], // degenerate small grid
];

describe("trajectory engine", () => {
  it("is deterministic per seed", () => {
    expect(createRun(42, 40, 24, 24)).toEqual(createRun(42, 40, 24, 24));
    expect(createRun(42, 40, 24, 24)).not.toEqual(createRun(43, 40, 24, 24));
    const a = mulberry32(7);
    const b = mulberry32(7);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });

  it.each(sizes)("produces a valid run on a %ix%i grid with %i episodes", (cols, rows, count) => {
    for (let seed = 1; seed <= 25; seed++) {
      const run = createRun(seed, cols, rows, count);
      expect(run.episodes).toHaveLength(count);
      expect(run.solved).toBe(run.episodes.filter((e) => e.pass).length);
      expect(run.solved).toBeGreaterThanOrEqual(1);
      expect(Number.isFinite(run.duration)).toBe(true);

      for (const ep of run.episodes) {
        expect(ep.pts.length).toBeGreaterThanOrEqual(1); // a failing episode can be blocked on its first move
        expect(ep.pts[0]).toEqual(run.start);
        const last = ep.pts[ep.pts.length - 1];
        // Passing episodes end on the goal; failing ones never do.
        if (ep.pass) expect(last).toEqual(run.goal);
        else expect(last).not.toEqual(run.goal);
        for (let i = 0; i < ep.pts.length; i++) {
          const [x, y] = ep.pts[i];
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThan(cols);
          expect(y).toBeLessThan(rows);
          if (i > 0) {
            const [px, py] = ep.pts[i - 1];
            // Lattice moves are orthogonal.
            expect(px === x || py === y).toBe(true);
          }
        }
        expect(ep.log.length).toBeGreaterThan(0);
        expect(ep.verdict).toMatch(ep.pass ? /passed/ : /^×/);
      }
    }
  });

  it("measures point-to-segment distance", () => {
    expect(segDist2(0, 1, -1, 0, 1, 0)).toBe(1);
    expect(segDist2(3, 0, -1, 0, 1, 0)).toBe(4);
    expect(segDist2(2, 2, 2, 2, 2, 2)).toBe(0);
  });
});
