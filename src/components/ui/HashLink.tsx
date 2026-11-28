"use client";

import type { ComponentProps } from "react";
import { focusSection } from "@/lib/focus";

type Props = ComponentProps<"a"> & { href: `#${string}` };

/**
 * Same-page anchor ("#work") that also moves keyboard focus to the target section once the
 * browser has started scrolling, so Tab continues from the section rather than the link.
 */
export function HashLink({ href, onClick, ...rest }: Props) {
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        const id = href.slice(1);
        requestAnimationFrame(() => focusSection(id));
      }}
      {...rest}
    />
  );
}
