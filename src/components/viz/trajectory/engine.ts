/**
 * Pure, deterministic generator for the hero's simulated agent episodes.
 * Episodes walk a lattice from a start node toward a goal ("the verifier").
 * Most stall; a few reach it. Everything here is illustrative, not real data.
 */

export type Pt = readonly [number, number];

export interface Episode {
  id: number;
  pts: Pt[];
  pass: boolean;
  /** ms before the first step. */
  delay: number;
  /** ms per segment. */
  stepMs: number;
  /** One illustrative command per segment. */
  log: string[];
  verdict: string;
}

export interface Run {
  start: Pt;
  goal: Pt;
  episodes: Episode[];
  /** ms until the last episode finishes. */
  duration: number;
  solved: number;
}

/** mulberry32: tiny seeded PRNG. */
export function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COMMANDS = [
  "docker compose ps",
  "docker logs api --tail 50",
  "kubectl get pods -n prod",
  "kubectl describe pod api-7c9f",
  "kubectl rollout status deploy/api",
  "terraform plan",
  "terraform validate",
  "curl -s :8080/health",
  "cat deploy/values.yaml",
  "grep -n ERROR /var/log/app.log",
  "systemctl status nginx",
  "git log --oneline -5",
  "git diff HEAD~1 -- k8s/",
  "journalctl -u worker -n 40",
  "helm upgrade api ./chart",
  "promtool check rules alerts.yml",
  "make test",
  "ss -ltnp",
];

const FAILS = [
  "× verifier: service unhealthy",
  "× verifier: config drift",
  "× verifier: alert not firing",
  "× stalled: step budget spent",
];

/** right, up, down, left. The reverse of k is 3 - k. */
const DIRS: Pt[] = [
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, 0],
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function walk(rng: () => number, id: number, pass: boolean, start: Pt, goal: Pt, cols: number, rows: number): Episode {
  const pts: Pt[] = [start];
  let [x, y] = start;
  let prev = -1;
  const budget = pass ? 90 : 5 + Math.floor(rng() * 24);

  for (let s = 0; s < budget; s++) {
    if (pass && x === goal[0] && y === goal[1]) break;
    const gx = Math.sign(goal[0] - x);
    const gy = Math.sign(goal[1] - y);
    const weights = DIRS.map(([dx, dy], k): number => {
      if (prev >= 0 && k === 3 - prev) return 0;
      if (dx !== 0) return dx === gx ? (pass ? 6 : 2.2) : gx === 0 ? 0.6 : 0.35;
      return dy === gy ? (pass ? 4 : 1.4) : gy === 0 ? 0.6 : 0.35;
    });
    let pick = rng() * weights.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < 3 && (pick -= weights[k]) > 0) k++;

    const [dx, dy] = DIRS[k];
    let len = 1 + Math.floor(rng() * 3);
    if (pass && dx === gx && dx !== 0) len = Math.min(len, Math.abs(goal[0] - x));
    if (pass && dy === gy && dy !== 0) len = Math.min(len, Math.abs(goal[1] - y));
    const nx = clamp(x + dx * len, 1, cols - 2);
    const ny = clamp(y + dy * len, 1, rows - 2);
    if (nx === x && ny === y) continue;
    if (!pass && nx === goal[0] && ny === goal[1]) break;
    pts.push([nx, ny]);
    x = nx;
    y = ny;
    prev = k;
  }

  if (pass) {
    if (x !== goal[0]) pts.push([goal[0], y]);
    if (y !== goal[1]) pts.push([goal[0], goal[1]]);
  }

  const log = pts.slice(1).map(() => COMMANDS[Math.floor(rng() * COMMANDS.length)]);
  return {
    id,
    pts,
    pass,
    delay: id * 90 + rng() * 240,
    stepMs: 42 + rng() * 38,
    log,
    verdict: pass ? "✓ verifier passed" : FAILS[Math.floor(rng() * FAILS.length)],
  };
}

export function createRun(seed: number, cols: number, rows: number, count: number): Run {
  const rng = mulberry32(seed);
  const start: Pt = [Math.max(1, Math.round(cols * 0.1)), clamp(Math.round(rows * 0.82), 1, rows - 2)];
  const goal: Pt = [clamp(Math.round(cols * 0.9), 2, cols - 2), Math.max(1, Math.round(rows * 0.16))];
  const solved = Math.min(count, 2 + Math.floor(rng() * 3));
  const passing = new Set<number>();
  while (passing.size < solved) passing.add(Math.floor(rng() * count));

  const episodes: Episode[] = [];
  let duration = 0;
  for (let i = 0; i < count; i++) {
    const ep = walk(rng, i, passing.has(i), start, goal, cols, rows);
    episodes.push(ep);
    duration = Math.max(duration, ep.delay + (ep.pts.length - 1) * ep.stepMs);
  }
  return { start, goal, episodes, duration, solved };
}

/** Squared distance from point p to segment ab. */
export function segDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  const t = len2 === 0 ? 0 : clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1);
  const cx = ax + vx * t - px;
  const cy = ay + vy * t - py;
  return cx * cx + cy * cy;
}
