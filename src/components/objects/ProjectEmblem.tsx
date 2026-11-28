import type { Project } from "@/content";

/**
 * A project's emblem: an instrument dial generated from its architecture. Each pipeline stage
 * is a node on an open ring, the pipeline is the path through them, and the final stage is the
 * amber "pass". Cross-chords come from a hash of the slug, so every project gets a distinct but
 * stable figure. Decorative (aria-hidden); pure SVG rendered on the server.
 */

const C = 200;
const R_NODES = 118;
const R_LABELS = 146;
const R_TICKS = 176;
const SPAN = 300; // degrees of the open ring
const START = 120; // degrees, measured clockwise from 3 o'clock; leaves the gap at the bottom

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const polar = (r: number, deg: number): [number, number] => {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)];
};

const f = (n: number) => n.toFixed(1);

export function ProjectEmblem({ project, className = "" }: { project: Project; className?: string }) {
  const n = project.architecture.length;
  const seed = hash(project.slug);
  const angle = (i: number) => START + (SPAN * i) / Math.max(1, n - 1);
  // Each node's radius varies by ±14 from the slug hash, so projects with the same number of
  // stages still get distinct silhouettes.
  const radius = (i: number) => R_NODES - 14 + (((seed >>> ((i * 3) % 27)) & 7) * 4);
  const nodes = Array.from({ length: n }, (_, i) => polar(radius(i), angle(i)));

  // Cross-chords: node i → i+2, chosen by the slug hash.
  const chords = nodes
    .map((p, i) => ({ from: p, to: nodes[i + 2], on: i + 2 < n && ((seed >> i) & 1) === 1 }))
    .filter((c) => c.on && c.to);

  const path = nodes.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join(" ");

  // Amber arc on the outer ring spanning the pipeline.
  const [ax, ay] = polar(R_TICKS + 10, angle(0));
  const [bx, by] = polar(R_TICKS + 10, angle(n - 1));
  const arc = `M${f(ax)} ${f(ay)} A${R_TICKS + 10} ${R_TICKS + 10} 0 1 1 ${f(bx)} ${f(by)}`;

  const [lx, ly] = nodes[n - 1];

  return (
    <svg viewBox="0 0 400 400" className={`emblem ${className}`} aria-hidden="true" focusable="false">
      <g className="emblem-ticks">
        <circle cx={C} cy={C} r={R_TICKS + 4} className="emblem-ring" />
        {Array.from({ length: 72 }, (_, i) => {
          const major = i % 6 === 0;
          const [x1, y1] = polar(R_TICKS - (major ? 10 : 4), i * 5);
          const [x2, y2] = polar(R_TICKS, i * 5);
          return <line key={i} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} className={major ? "emblem-tick-major" : "emblem-tick"} />;
        })}
      </g>
      <path d={arc} className="emblem-arc" />

      <circle cx={C} cy={C} r={R_NODES} className="emblem-orbit" />
      {chords.map((c, i) => (
        <line key={i} x1={f(c.from[0])} y1={f(c.from[1])} x2={f(c.to![0])} y2={f(c.to![1])} className="emblem-chord" />
      ))}
      <path d={path} className="emblem-path" pathLength={1} />

      {nodes.map(([x, y], i) => {
        const [tx, ty] = polar(R_LABELS, angle(i));
        return (
          <g key={i}>
            {i < n - 1 && <circle cx={f(x)} cy={f(y)} r={5} className="emblem-node" />}
            <text x={f(tx)} y={f(ty)} className="emblem-index" textAnchor="middle" dominantBaseline="middle">
              {String(i + 1).padStart(2, "0")}
            </text>
          </g>
        );
      })}
      <circle cx={f(lx)} cy={f(ly)} r={15} className="emblem-pass-ring" />
      <circle cx={f(lx)} cy={f(ly)} r={7} className="emblem-pass" />

      <g className="emblem-core">
        <line x1={C - 14} y1={C} x2={C + 14} y2={C} className="emblem-cross" />
        <line x1={C} y1={C - 14} x2={C} y2={C + 14} className="emblem-cross" />
        <text x={C} y={C + 44} textAnchor="middle" className="emblem-caption">
          {String(n).padStart(2, "0")} STAGES
        </text>
      </g>
    </svg>
  );
}
