import type { CSSProperties } from "react";
import { sectionCopy } from "@/content";

/**
 * "Anatomy of a task": an isometric exploded drawing of the three layers in Abhiraj's work —
 * the environment, the agent's recorded rollout, and the verifier. Pure SVG + CSS, no JS.
 * The layers separate as the figure scrolls into view (CSS scroll-driven animation); browsers
 * without scroll timelines, and reduced-motion users, see the exploded state directly.
 */

const copy = sectionCopy.objects.anatomy;

const CX = 200;
const A = 150; // half-width of a slab's top face
const B = 75; // half-height (2:1 isometric)
const T = 20; // slab thickness
const BASE_Y = 372; // top-face centre of the bottom slab when collapsed
const STEP = T + 4; // collapsed spacing between slabs
const LIFT = 92; // extra separation per layer when exploded

type Pt = [number, number];

/** Point on a slab's top face: s runs toward the right vertex, t toward the left vertex. */
const onTop = (cy: number, s: number, t: number): Pt => [CX + A * (s - t), cy - B + B * (s + t)];
const pts = (list: Pt[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function Slab({ cy, accent = false }: { cy: number; accent?: boolean }) {
  const top: Pt[] = [
    [CX, cy - B],
    [CX + A, cy],
    [CX, cy + B],
    [CX - A, cy],
  ];
  const left: Pt[] = [
    [CX - A, cy],
    [CX, cy + B],
    [CX, cy + B + T],
    [CX - A, cy + T],
  ];
  const right: Pt[] = [
    [CX, cy + B],
    [CX + A, cy],
    [CX + A, cy + T],
    [CX, cy + B + T],
  ];
  return (
    <g className="anatomy-slab">
      <polygon points={pts(left)} className="anatomy-face-left" />
      <polygon points={pts(right)} className="anatomy-face-right" />
      <polygon points={pts(top)} className={accent ? "anatomy-face-top anatomy-face-accent" : "anatomy-face-top"} />
    </g>
  );
}

/** Nine small containers on the environment slab. */
function Containers({ cy }: { cy: number }) {
  const cells = [0.22, 0.5, 0.78].flatMap((s) => [0.22, 0.5, 0.78].map((t) => [s, t] as const));
  const a = 15;
  const b = 7.5;
  const h = 9;
  return (
    <g className="anatomy-containers">
      {cells.map(([s, t]) => {
        const [x, y] = onTop(cy, s, t);
        const top = y - h;
        return (
          <g key={`${s}-${t}`}>
            <polygon points={pts([[x - a, top], [x, top + b], [x, top + b + h], [x - a, top + h]])} className="anatomy-face-left" />
            <polygon points={pts([[x, top + b], [x + a, top], [x + a, top + h], [x, top + b + h]])} className="anatomy-face-right" />
            <polygon points={pts([[x, top - b], [x + a, top], [x, top + b], [x - a, top]])} className="anatomy-face-top" />
          </g>
        );
      })}
    </g>
  );
}

/** A lattice trajectory drawn flat on the rollout slab: one passing run, one dead end. */
function Rollout({ cy }: { cy: number }) {
  const pass: [number, number][] = [
    [0.12, 0.86],
    [0.12, 0.62],
    [0.38, 0.62],
    [0.38, 0.38],
    [0.64, 0.38],
    [0.64, 0.16],
    [0.9, 0.16],
  ];
  const fail: [number, number][] = [
    [0.38, 0.62],
    [0.62, 0.62],
    [0.62, 0.8],
  ];
  const passPts = pass.map(([s, t]) => onTop(cy, s, t));
  const failPts = fail.map(([s, t]) => onTop(cy, s, t));
  const [fx, fy] = failPts[failPts.length - 1];
  const [hx, hy] = passPts[passPts.length - 1];
  return (
    <g>
      <polyline points={pts(failPts)} className="anatomy-fail" />
      <path d={`M${fx - 4} ${fy - 4} l8 8 m0 -8 l-8 8`} className="anatomy-fail-x" />
      <polyline points={pts(passPts)} className="anatomy-pass" pathLength={1} />
      {passPts.slice(0, -1).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.2} className="anatomy-dot" />
      ))}
      <circle cx={hx} cy={hy} r={4.5} className="anatomy-head" />
    </g>
  );
}

/** Check mark lying flat on the verifier slab. */
function Verifier({ cy }: { cy: number }) {
  const check = [onTop(cy, 0.34, 0.56), onTop(cy, 0.47, 0.7), onTop(cy, 0.72, 0.3)];
  return (
    <g>
      <ellipse cx={CX} cy={cy} rx={A * 0.5} ry={B * 0.5} className="anatomy-ring" />
      <polyline points={pts(check)} className="anatomy-check" />
    </g>
  );
}

/** Split a note into lines of at most `max` characters. */
function wrap(text: string, max = 24): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function Label({ cy, index, name, note }: { cy: number; index: string; name: string; note: string }) {
  const x0 = CX + A + 6;
  const x1 = CX + A + 30;
  return (
    <g className="anatomy-label">
      <line x1={x0} y1={cy} x2={x1} y2={cy} className="anatomy-leader" />
      <circle cx={x0} cy={cy} r={2} className="anatomy-dot" />
      <text x={x1 + 8} y={cy - 6} className="anatomy-label-name">
        <tspan className="anatomy-label-index">{index}</tspan> {name.toUpperCase()}
      </text>
      {wrap(note).map((line, i) => (
        <text key={i} x={x1 + 8} y={cy + 12 + i * 15} className="anatomy-label-note">
          {line}
        </text>
      ))}
    </g>
  );
}

export function TaskAnatomy({ className = "" }: { className?: string }) {
  const layers = copy.layers;
  return (
    <figure className={`anatomy ${className}`}>
      <svg viewBox="0 0 560 520" className="anatomy-svg" aria-hidden="true" focusable="false">
        {/* Bottom to top. Each layer lifts by --lift as the figure scrolls in. */}
        {layers.map((layer, i) => {
          const cy = BASE_Y - i * STEP;
          return (
            <g
              key={layer.index}
              className="anatomy-layer"
              data-layer={i}
              style={{ "--lift": `${-i * LIFT}px` } as CSSProperties}
            >
              <Slab cy={cy} accent={i === layers.length - 1} />
              {i === 0 && <Containers cy={cy} />}
              {i === 1 && <Rollout cy={cy} />}
              {i === 2 && <Verifier cy={cy} />}
              <Label cy={cy + T / 2} index={layer.index} name={layer.name} note={layer.note} />
            </g>
          );
        })}
      </svg>
      <figcaption className="anatomy-caption">
        <span className="text-signal">Fig. 01</span> <span aria-hidden="true">—</span> {copy.title}
        <span className="sr-only">. {copy.summary}</span>
      </figcaption>
    </figure>
  );
}
