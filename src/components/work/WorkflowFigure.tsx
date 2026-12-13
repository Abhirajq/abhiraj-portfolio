"use client";

import { useState } from "react";
import type { ProjectSlug } from "@/content/types";
import { workflowFigures } from "@/content/workflow-figures";
import { BundleInspector } from "./BundleInspector";

// Drawings share a scale and palette. Their topology follows each project's workflow.
function RolloutDiagram({ active }: { active: number }) {
  const [agent, state, verifier] = workflowFigures["proving-ground"].labels;
  return <>
    <rect x="16" y="30" width="181" height="126" rx="8" className="wf-boundary" />
    <rect x="242" y="30" width="126" height="126" rx="8" className="wf-boundary" />
    <rect className="wf-focus" x={[24,119,249][active]} y="42" width={[78,70,112][active]} height="103" rx="6" />
    <rect x="30" y="55" width="65" height="54" rx="5" className="wf-panel" />
    <path d="M30 68h65 M38 61h3m4 0h3" />
    <path className="wf-accent" d="m43 80 7 6-7 6m13 0h14 M99 83h23m-6-5 6 5-6 5" />
    <path className="wf-panel" d="m131 71 23-12 23 12v26l-23 12-23-12z" />
    <path d="m131 71 23 12 23-12m-23 12v26" />
    <text x="63" y="135">{agent}</text><text x="154" y="135">{state}</text>
    <path className="wf-accent" d="M182 83h50m-6-5 6 5-6 5" />
    <path className="wf-panel" d="m305 52 24 9v19q0 17-24 31-24-14-24-31V61z" />
    <path className="wf-accent" d="m295 81 7 7 14-17" />
    <text x="305" y="135">{verifier}</text>
  </>;
}

function MemoryDiagram({ active }: { active: number }) {
  const [memory, author, auditor] = workflowFigures["task-triad"].labels;
  return <>
    <rect className="wf-focus" x={active === 0 ? 26 : 270} y="98" width="88" height="80" rx="8" />
    <path className="wf-wire" d="M158 55h-39q-12 0-12 12v12q0 12-12 12H70v14m158-50h37q12 0 12 12v12q0 12 12 12h25v14" />
    <path className="wf-accent" d="m65 100 5 5 5-5m234 0 5 5 5-5" />
    <path className="wf-panel" d="m155 51 37-17 37 17-37 17z m0 10 37 17 37-17m-74 10 37 17 37-17" />
    <text x="192" y="18">{memory}</text>
    <rect x="43" y="112" width="54" height="34" rx="7" className="wf-panel" />
    <path className="wf-accent" d="m59 136 3-9 13-12 5 5-13 12z M72 137h11" />
    <rect x="287" y="112" width="54" height="34" rx="7" className="wf-panel" />
    <circle cx="311" cy="126" r="8" /><path className="wf-accent" d="m317 132 8 8" />
    <text x="70" y="167">{author}</text><text x="314" y="167">{auditor}</text>
  </>;
}

function BatchDiagram() {
  const [issue, runs, tests, bundle] = workflowFigures["agent-eval-harness"].labels;
  return <>
    <path className="wf-wire" d="M56 88h70m-53 0q9 0 9-10V62q0-12 12-12h32m-53 38q9 0 9 10v16q0 12 12 12h32 M161 50h20q12 0 12 12v16q0 10 10 10h21m-63 0h63m-63 38h20q12 0 12-12V98q0-10 10-10 M269 88h43" />
    <path className="wf-panel" d="M24 66h22l11 11v34H24z M46 66v12h11" />
    <path d="M31 88h17m-17 8h12" />
    {[50,88,126].map(y => <g key={y}>
      <rect x="119" y={y-12} width="43" height="24" rx="4" className="wf-panel" />
      <path className="wf-accent" d={`m126 ${y-4} 5 4-5 4m11 0h9`} />
    </g>)}
    <path className="wf-panel" d="m247 63 25 25-25 25-25-25z" />
    <path className="wf-accent" d="m237 88 7 7 13-16 M303 83l6 5-6 5" />
    <path className="wf-panel" d="m316 78 23-12 23 12v25l-23 12-23-12z" />
    <path d="m316 78 23 12 23-12m-23 12v25" />
    <text x="40" y="162">{issue}</text><text x="140" y="162">{runs}</text>
    <text x="247" y="162">{tests}</text><text x="340" y="162">{bundle}</text>
  </>;
}

export function WorkflowFigure({ slug }: { slug: ProjectSlug }) {
  const [active, setActive] = useState(0);
  if (slug !== "proving-ground" && slug !== "task-triad" && slug !== "agent-eval-harness") return null;
  const { title, caption } = workflowFigures[slug];
  const replay = slug === "proving-ground";
  const steps = replay ? workflowFigures["proving-ground"].replay : workflowFigures["task-triad"].perspectives;
  return (
    <figure className="workflow-figure">
      <figcaption>
        <strong>{title}</strong>
        <p>{caption}</p>
      </figcaption>
      <div className="workflow-drawing">
        <svg viewBox="0 0 384 184" role="img" aria-label={workflowFigures[slug].labels.join(", ")}>
          {replay ? <RolloutDiagram active={active} /> : slug === "task-triad" ? <MemoryDiagram active={active} /> : <BatchDiagram />}
        </svg>
      </div>
      {slug === "agent-eval-harness" ? <BundleInspector /> : (
        <div className="workflow-controls">
          <div>
            <p className="label-mono text-signal">{replay ? "Illustrative replay · Go release pipeline" : "Agent perspective"}</p>
            <div className="workflow-buttons" role="group" aria-label={replay ? "Replay controls" : "Agent perspective"}>
              {replay ? <>
                <button type="button" disabled={active === 0} onClick={() => setActive(active - 1)}>Previous step</button>
                <button type="button" onClick={() => setActive((active + 1) % steps.length)}>
                  {active === steps.length - 1 ? "Replay from start" : "Next step"}
                </button>
              </> : ["Author", "Auditor"].map((role, i) => (
                <button key={role} type="button" aria-pressed={i === active} onClick={() => setActive(i)}>{role}</button>
              ))}
            </div>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <strong>{replay && `${active + 1} / ${steps.length} · `}{steps[active].title}</strong>
            <p>{steps[active].detail}</p>
          </div>
        </div>
      )}
    </figure>
  );
}
