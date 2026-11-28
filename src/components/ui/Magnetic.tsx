"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { hasFinePointer, prefersReducedMotion } from "@/lib/media";

interface Props {
  children: ReactNode;
  /** Fraction of the pointer offset the element follows (0–1). */
  strength?: number;
  className?: string;
}

/**
 * Pulls its child toward the pointer while hovered, then springs back.
 * The outer span is measured and never moves; only the inner span is translated, so the
 * element's own offset can't feed back into the next measurement (no jitter).
 * Disabled for coarse pointers and reduced motion; the child stays fully usable either way.
 */
export function Magnetic({ children, strength = 0.3, className = "" }: Props) {
  const outerRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || !hasFinePointer() || prefersReducedMotion()) return;

    let frame = 0;

    const onMove = (e: PointerEvent) => {
      const r = outer.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        inner.style.transition = "transform 120ms var(--ease-out)";
        inner.style.transform = `translate3d(${dx * strength}px, ${dy * strength}px, 0)`;
      });
    };

    const onLeave = () => {
      cancelAnimationFrame(frame);
      inner.style.transition = "transform 700ms var(--ease-spring)";
      inner.style.transform = "translate3d(0, 0, 0)";
    };

    outer.addEventListener("pointermove", onMove);
    outer.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      outer.removeEventListener("pointermove", onMove);
      outer.removeEventListener("pointerleave", onLeave);
    };
  }, [strength]);

  return (
    <span ref={outerRef} className={`inline-block ${className}`}>
      <span ref={innerRef} className="inline-block">
        {children}
      </span>
    </span>
  );
}
