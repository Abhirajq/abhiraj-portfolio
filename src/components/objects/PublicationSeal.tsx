import { formatMonth } from "@/lib/format";
import type { Recognition } from "@/content";

/**
 * A circular stamp for the publication: its venue and date on a ring around a check mark.
 * The ring turns as the page scrolls (CSS scroll-driven; static without support or under
 * reduced motion). Decorative: the same facts are in the citation beside it.
 */
export function PublicationSeal({ item, className = "" }: { item: Recognition; className?: string }) {
  const venue = /\(([^)]+)\)/.exec(item.context)?.[1] ?? item.context;
  const phrase = `PUBLISHED · ${venue} · ${formatMonth(item.date).toUpperCase()} · `;
  const r = 78;
  const circumference = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 200 200" className={`seal ${className}`} aria-hidden="true" focusable="false">
      <defs>
        <path id="seal-ring" d={`M100 100 m-${r} 0 a${r} ${r} 0 1 1 ${2 * r} 0 a${r} ${r} 0 1 1 -${2 * r} 0`} />
      </defs>
      <circle cx="100" cy="100" r="96" className="seal-outer" />
      <circle cx="100" cy="100" r="62" className="seal-inner" />
      <g className="seal-text-ring">
        <text className="seal-text">
          <textPath href="#seal-ring" textLength={circumference - 6} lengthAdjust="spacing">
            {phrase.repeat(2)}
          </textPath>
        </text>
      </g>
      <polyline points="76,102 93,119 126,84" className="seal-check" />
    </svg>
  );
}
