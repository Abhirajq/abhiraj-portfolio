"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { prefersReducedMotion } from "@/lib/media";

const SELECTOR = "[data-reveal]:not(.is-in)";

/**
 * One IntersectionObserver for every [data-reveal] element on the page.
 * Server components only add the attribute; this island does the rest.
 *
 * On mount it marks <html> with `reveal-ready`; the inline script in layout.tsx removes the
 * `js` class (showing everything) if that never happens, e.g. when a chunk fails to load.
 * Rescans on navigation, and observes only newly added subtrees after that.
 */
export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const html = document.documentElement;
    const reveal = (el: Element) => el.classList.add("is-in");

    // Late hydration: the failsafe already showed everything by removing `js`. Keep it all
    // visible, then restore `js` so components that collapse under it (accordions, step lists,
    // tabs) match their now-interactive state.
    if (!html.classList.contains("js")) {
      document.querySelectorAll(SELECTOR).forEach(reveal);
      html.classList.add("js");
    }
    html.classList.add("reveal-ready");

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      document.querySelectorAll(SELECTOR).forEach(reveal);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal(entry.target);
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0 },
    );

    const observeWithin = (root: ParentNode) => root.querySelectorAll(SELECTOR).forEach((el) => io.observe(el));
    observeWithin(document);

    const mo = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(SELECTOR)) io.observe(node);
          observeWithin(node);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return null;
}
