"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { focusSection } from "@/lib/focus";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { section: string };

/**
 * Link to a home-page section ("/#work") from anywhere. On the home page it also moves keyboard
 * focus to the section (WCAG 2.4.3); arriving from another page is handled by SiteHeader.
 */
export function SectionLink({ section, onClick, ...rest }: Props) {
  const pathname = usePathname();
  return (
    <Link
      href={`/#${section}`}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || pathname !== "/") return;
        requestAnimationFrame(() => focusSection(section));
      }}
      {...rest}
    />
  );
}
