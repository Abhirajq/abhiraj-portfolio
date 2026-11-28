"use client";

import { useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from "react";
import type { ArchitectureStep } from "@/content/types";

interface Props {
  steps: ArchitectureStep[];
  variant: "full" | "mini";
  /** Accessible name for the interactive flow (full variant). */
  label?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/* The flow is drawn horizontally from 64rem up and vertically below (see work.css). */
const WIDE = "(min-width: 64rem)";
function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const isWide = () => window.matchMedia(WIDE).matches;

/**
 * A system drawn as the path a unit of work takes through it.
 * "full": an ARIA tabs widget. Each stage is a tab; the panel explains what happens there.
 * "mini": a compact, decorative step rail used in hover previews.
 */
export function ArchitectureFlow({ steps, variant, label = "System architecture" }: Props) {
  return variant === "mini" ? <MiniFlow steps={steps} /> : <FullFlow steps={steps} label={label} />;
}

function FullFlow({ steps, label }: { steps: ArchitectureStep[]; label: string }) {
  const uid = useId();
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = steps.length;
  const wide = useSyncExternalStore(subscribeWide, isWide, () => true);

  const select = (i: number, focus = true) => {
    const next = (i + count) % count;
    setSelected(next);
    if (focus) tabRefs.current[next]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        select(i + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        select(i - 1);
        break;
      case "Home":
        e.preventDefault();
        select(0);
        break;
      case "End":
        e.preventDefault();
        select(count - 1);
        break;
    }
  };

  const panelId = `${uid}-panel`;
  const step = steps[selected];

  return (
    <div className="arch" style={{ "--n": count, "--sel": selected } as CSSProperties}>
      <div className="arch-flow">
        <span aria-hidden="true" className="arch-track">
          <span className="arch-progress" />
          <span className="arch-lane">
            {/* Re-keyed per selection so the packet makes one pass each time a stage is chosen. */}
            <span key={selected} className="arch-packet" />
          </span>
        </span>
        <div
          role="tablist"
          aria-label={label}
          aria-orientation={wide ? "horizontal" : "vertical"}
          className="arch-tabs"
        >
          {steps.map((s, i) => {
            const isSelected = i === selected;
            return (
              <button
                key={`${i}-${s.label}`}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${i}`}
                aria-selected={isSelected}
                aria-controls={panelId}
                tabIndex={isSelected ? 0 : -1}
                data-state={isSelected ? "active" : i < selected ? "done" : "todo"}
                className="arch-node"
                onClick={() => select(i, false)}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                <span aria-hidden="true" className="arch-marker" />
                <span className="arch-index">{pad(i + 1)}</span>
                <span className="arch-label">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={`${uid}-tab-${selected}`}
        tabIndex={0}
        className="arch-panel"
      >
        <p className="arch-panel-meta">
          <span className="text-signal">Stage {pad(selected + 1)}</span>
          <span aria-hidden="true"> / {pad(count)}</span>
          <span className="sr-only"> of {count}</span>
        </p>
        <p key={selected} className="arch-panel-title">
          {step.label}
        </p>
        <p key={`d-${selected}`} className="arch-panel-detail">
          {step.detail}
        </p>
      </div>

      {/* Without JavaScript the tabs can't switch, so every stage is listed instead (see work.css). */}
      <ol className="arch-static">
        {steps.map((s, i) => (
          <li key={`${i}-${s.label}`}>
            <span className="arch-index">{pad(i + 1)}</span>
            <span className="arch-panel-title">{s.label}</span>
            <span className="arch-panel-detail">{s.detail}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function MiniFlow({ steps }: { steps: ArchitectureStep[] }) {
  return (
    <div aria-hidden="true" className="mini-flow">
      <span className="mini-rail">
        <span className="mini-packet" />
      </span>
      <ol className="mini-steps">
        {steps.map((s, i) => (
          <li key={`${i}-${s.label}`} className="mini-step">
            <span className="mini-dot" />
            <span className="mini-index">{pad(i + 1)}</span>
            <span className="mini-label">{s.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
