"use client";

import { useEffect, useRef } from "react";
import { hasFinePointer, prefersReducedMotion } from "@/lib/media";

const INTERACTIVE = "a, button, summary, [role='button'], input, textarea, select, label, [data-cursor]";

/**
 * A ring that trails the native cursor (which stays visible), grows over interactive
 * elements and shows the data-cursor label when one is set. Fine pointers only;
 * off under reduced motion. Purely decorative: aria-hidden and pointer-events none.
 */
export function Cursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    const label = labelRef.current;
    if (!ring || !label || !hasFinePointer() || prefersReducedMotion()) return;

    let x = -100;
    let y = -100;
    let tx = -100;
    let ty = -100;
    let frame = 0;
    let running = false;
    let state = "idle";
    let text = "";

    const tick = () => {
      x += (tx - x) * 0.2;
      y += (ty - y) * 0.2;
      ring.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (Math.abs(tx - x) < 0.1 && Math.abs(ty - y) < 0.1) {
        running = false;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!running) {
        running = true;
        frame = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      if (ring.dataset.visible !== "true") {
        x = tx;
        y = ty;
        ring.dataset.visible = "true";
      }
      start();
    };

    // Touch the DOM only when the state or label actually changes.
    const onOver = (e: PointerEvent) => {
      const target = (e.target as Element | null)?.closest?.(INTERACTIVE);
      const nextText = target?.getAttribute("data-cursor") ?? "";
      const nextState = target ? (nextText ? "label" : "hover") : "idle";
      if (nextState !== state) {
        state = nextState;
        ring.dataset.state = nextState;
      }
      if (nextText !== text) {
        text = nextText;
        label.textContent = nextText;
      }
    };

    const onLeaveWindow = () => {
      ring.dataset.visible = "false";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeaveWindow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeaveWindow);
    };
  }, []);

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      data-visible="false"
      data-state="idle"
      className="cursor-ring pointer-events-none fixed left-0 top-0 z-[90] hidden [@media(pointer:fine)]:block"
    >
      <span ref={labelRef} className="cursor-label" />
    </div>
  );
}
