"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ArchitectureStep } from "@/content/types";
import { ArchitectureFlow } from "@/components/viz/ArchitectureFlow";

export interface PreviewItem {
  slug: string;
  title: string;
  category: string;
  steps: ArchitectureStep[];
}

const PANEL_W = 300;
const OFFSET = 28;

/**
 * Wraps the featured project list. While a row is hovered with a fine pointer on a wide screen,
 * a panel follows the cursor showing that project's pipeline. Decorative: aria-hidden and
 * pointer-events none. Under reduced motion it sits beside the row instead of following.
 * Escape or scrolling dismisses it until the pointer moves to another row (WCAG 1.4.13).
 */
export function PreviewHost({ items, children }: { items: PreviewItem[]; children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const panel = panelRef.current;
    if (!host || !panel) return;

    const fine = window.matchMedia("(pointer: fine) and (min-width: 1024px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let frame = 0;
    let running = false;
    let shown = false;
    let dismissedRow: Element | null = null;
    let currentRow: Element | null = null;
    // Measured once per show, not on every pointer move (reading layout per move forced reflow).
    let panelHeight = 220;

    const clampTarget = (cx: number, cy: number) => {
      const h = panelHeight;
      let nx = cx + OFFSET;
      if (nx + PANEL_W > window.innerWidth - 16) nx = cx - OFFSET - PANEL_W;
      const ny = Math.min(Math.max(cy - h / 2, 16), window.innerHeight - h - 16);
      return [nx, ny] as const;
    };

    const tick = () => {
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      panel.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (Math.abs(tx - x) < 0.2 && Math.abs(ty - y) < 0.2) {
        running = false;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    let placedFor: Element | null = null;

    const place = (row: Element, e: PointerEvent) => {
      if (reduce.matches) {
        // No following: place once where the row was entered, then hold still.
        if (placedFor === row && shown) return;
        placedFor = row;
        [tx, ty] = clampTarget(e.clientX, e.clientY);
        x = tx;
        y = ty;
        panel.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        return;
      }
      [tx, ty] = clampTarget(e.clientX, e.clientY);
      if (!shown) {
        x = tx;
        y = ty;
        panel.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
      if (!running) {
        running = true;
        frame = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!fine.matches || e.pointerType !== "mouse") return;
      const row = (e.target as Element | null)?.closest?.("[data-preview-slug]");
      if (!row) {
        if (shown) {
          shown = false;
          setActive(null);
        }
        return;
      }
      if (row === dismissedRow) return;
      dismissedRow = null;
      currentRow = row;
      const slug = row.getAttribute("data-preview-slug");
      if (!shown) panelHeight = panel.offsetHeight || 220;
      place(row, e);
      if (!shown) shown = true;
      setActive((prev) => (prev === slug ? prev : slug));
    };

    const hide = () => {
      shown = false;
      setActive(null);
    };

    const onLeave = () => {
      dismissedRow = null;
      hide();
    };

    const dismiss = (e?: KeyboardEvent) => {
      if (!shown || (e && e.key !== "Escape")) return;
      dismissedRow = currentRow;
      hide();
    };
    const onScroll = () => dismiss();

    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    window.addEventListener("keydown", dismiss);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={hostRef} className="relative">
      {children}
      <div
        ref={panelRef}
        aria-hidden="true"
        data-active={active !== null}
        className="preview-panel"
        style={{ width: PANEL_W }}
      >
        {items.map((item) => (
          <div key={item.slug} className="preview-card" data-on={active === item.slug}>
            <p className="preview-head">
              <span>{item.title}</span>
              <span className="text-faint">{item.category}</span>
            </p>
            <ArchitectureFlow steps={item.steps} variant="mini" />
          </div>
        ))}
      </div>
    </div>
  );
}
