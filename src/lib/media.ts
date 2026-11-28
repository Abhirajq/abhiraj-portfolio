/**
 * Client-side media query helpers, shared by the motion islands. Each returns false during
 * server rendering, so callers must only use them inside effects or event handlers.
 */

function matches(query: string): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches;
}

export const prefersReducedMotion = () => matches("(prefers-reduced-motion: reduce)");

/** True for a precise pointer (mouse, trackpad); false for touch-only devices. */
export const hasFinePointer = () => matches("(pointer: fine)");

/** useSyncExternalStore subscription for the reduced-motion preference (reacts to OS changes). */
export function subscribeReducedMotion(onChange: () => void): () => void {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** 7 → "07". */
export const pad2 = (n: number) => String(n).padStart(2, "0");
