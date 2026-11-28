"use client";

import { useState, type CSSProperties } from "react";

interface Props {
  /** id of the list, referenced by the toggle's aria-controls. */
  id: string;
  steps: string[];
  /** Steps visible while collapsed. */
  initial?: number;
}

/**
 * A role's responsibilities as numbered trajectory steps. Every step is server-rendered;
 * the extras are hidden only when JS is running (html.js), so nothing is lost without JS.
 */
export function StepList({ id, steps, initial = 3 }: Props) {
  const [expanded, setExpanded] = useState(false);
  const extra = Math.max(0, steps.length - initial);

  return (
    <div className="mt-8">
      <ol id={id} role="list" className="exp-steps" data-collapsed={!expanded && extra > 0 ? "true" : "false"}>
        {steps.map((step, i) => {
          const isExtra = i >= initial;
          return (
            <li
              key={step}
              className="exp-step"
              data-extra={isExtra ? "true" : undefined}
              data-reveal
              style={{ "--i": isExtra ? i - initial : i } as CSSProperties}
            >
              <span className="exp-step-index data-mono" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
                <span className="exp-step-arrow">→</span>
              </span>
              <p>{step}</p>
            </li>
          );
        })}
      </ol>
      {extra > 0 && (
        <button
          type="button"
          className="exp-toggle label-mono"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Show fewer steps" : `Show all ${steps.length} steps`}
          <span aria-hidden="true">{expanded ? "↑" : "↓"}</span>
        </button>
      )}
    </div>
  );
}
