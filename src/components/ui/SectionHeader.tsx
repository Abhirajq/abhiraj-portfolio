import type { CSSProperties, ReactNode } from "react";

interface Props {
  /** Two-digit index, e.g. "01". */
  index: string;
  label: string;
  /** Each entry renders as one masked line. */
  lines: string[];
  /** id for the h2, referenced by the section's aria-labelledby. */
  headingId: string;
  children?: ReactNode;
  className?: string;
}

/**
 * Section opener: a mono index in the left margin and a large condensed heading
 * whose lines rise out of a mask when scrolled into view.
 */
export function SectionHeader({ index, label, lines, headingId, children, className = "" }: Props) {
  return (
    <header className={`grid-page gap-y-6 ${className}`}>
      <p className="label-mono col-span-12 flex items-center gap-3 text-faint md:col-span-3 md:pt-3" data-reveal="fade">
        <span className="text-signal">§{index}</span>
        <span aria-hidden="true" className="h-px w-8 bg-line-strong" />
        <span>{label}</span>
      </p>
      <div className="col-span-12 md:col-span-9">
        <h2 id={headingId} tabIndex={-1} className="text-h2" data-reveal="mask">
          {lines.map((line, i) => (
            <span key={line} className="line" style={{ "--i": i } as CSSProperties}>
              <span>{line}</span>
            </span>
          ))}
        </h2>
        {children}
      </div>
    </header>
  );
}
