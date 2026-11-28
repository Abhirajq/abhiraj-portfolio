import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { isExternal } from "@/lib/nav";

type Props = Omit<ComponentProps<"a">, "href" | "children"> & {
  href: string;
  children: ReactNode;
  /** Show the ↗ marker on external links (default true). */
  showArrow?: boolean;
};

/**
 * One link component for the whole site. External links open in a new tab with
 * rel="noopener noreferrer" and announce that to screen readers. Internal links use next/link.
 */
export function SmartLink({ href, children, showArrow = true, ...rest }: Props) {
  if (isExternal(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
        {children}
        {showArrow && (
          <span aria-hidden="true" className="ml-1 inline-block">
            ↗
          </span>
        )}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  if (href.startsWith("mailto:") || href.endsWith(".pdf")) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} {...rest}>
      {children}
    </Link>
  );
}
