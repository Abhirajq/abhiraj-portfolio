"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/media";

const W = 400;
const H = 160;
const MID = H / 2;
const INTRO_MS = 2200;

/** The trace: a carrier plus harmonics, tapered at both ends, scaled by `energy` (0–1). */
function tracePath(phase: number, energy: number): string {
  const amp = 9 + energy * 46;
  const freq = 2.5 + energy * 4;
  let d = "";
  for (let x = 0; x <= W; x += 4) {
    const u = x / W;
    const taper = Math.sin(Math.PI * u); // 0 at the edges
    const y =
      MID -
      taper *
        amp *
        (Math.sin(2 * Math.PI * freq * u + phase) * 0.75 +
          Math.sin(2 * Math.PI * freq * 2.3 * u - phase * 1.7) * 0.25 * energy);
    d += `${x ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }
  return d;
}

/**
 * An oscilloscope beside "Let's talk." It rests as a still, quiet trace; plays a short sweep
 * when it first scrolls into view; and responds while someone types in the contact form, then
 * settles back. No loop runs while idle (WCAG 2.2.2), and reduced motion gets the still trace.
 * Decorative: aria-hidden.
 */
export function SignalScope({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const traceRef = useRef<SVGPathElement>(null);
  const glowRef = useRef<SVGPathElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const trace = traceRef.current;
    const glow = glowRef.current;
    const status = statusRef.current;
    if (!root || !trace || !glow || !status) return;

    let phase = 0;
    let energy = 0;
    let introLeft = 0;
    let frame = 0;
    let last = 0;
    let label = "";

    const render = () => {
      const d = tracePath(phase, energy);
      trace.setAttribute("d", d);
      glow.setAttribute("d", d);
      const next = energy > 0.12 ? "Receiving" : "Listening";
      if (next !== label) {
        label = next;
        status.textContent = next;
        root.dataset.active = String(next === "Receiving");
      }
    };
    render();
    if (prefersReducedMotion()) return;

    const tick = (now: number) => {
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      phase += dt * (0.0025 + energy * 0.012);
      energy *= Math.pow(0.965, dt / 16);
      introLeft = Math.max(0, introLeft - dt);
      render();
      if (energy > 0.005 || introLeft > 0) {
        frame = requestAnimationFrame(tick);
      } else {
        energy = 0;
        frame = 0;
        last = 0;
        render();
      }
    };
    const start = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    // One intro sweep the first time the scope is seen.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          introLeft = INTRO_MS;
          energy = Math.max(energy, 0.35);
          start();
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(root);

    // Typing in the contact form drives the signal.
    const onInput = (e: Event) => {
      if (!(e.target as Element | null)?.closest?.("#contact form")) return;
      energy = Math.min(1, energy + 0.28);
      start();
    };
    document.addEventListener("input", onInput);

    return () => {
      io.disconnect();
      document.removeEventListener("input", onInput);
      cancelAnimationFrame(frame);
    };
  }, []);

  const verticals = Array.from({ length: 9 }, (_, i) => ((i + 1) * W) / 10);
  const horizontals = [H / 4, H / 2, (3 * H) / 4];

  return (
    <div ref={rootRef} className={`scope ${className}`} aria-hidden="true" data-active="false">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="scope-svg" focusable="false">
        <rect x="0.5" y="0.5" width={W - 1} height={H - 1} className="scope-frame" />
        {verticals.map((x) => (
          <line key={`v${x}`} x1={x} y1={0} x2={x} y2={H} className="scope-grid" />
        ))}
        {horizontals.map((y) => (
          <line key={`h${y}`} x1={0} y1={y} x2={W} y2={y} className={y === MID ? "scope-axis" : "scope-grid"} />
        ))}
        <path ref={glowRef} className="scope-glow" />
        <path ref={traceRef} className="scope-trace" />
      </svg>
      <div className="scope-readout">
        <span>CH1</span>
        <span>
          <span className="scope-led" /> <span ref={statusRef}>Listening</span>
        </span>
      </div>
    </div>
  );
}
