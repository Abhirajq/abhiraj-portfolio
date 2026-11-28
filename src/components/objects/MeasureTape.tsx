import { sectionCopy } from "@/content";

/**
 * A ruler band between sections: tick marks and the working vocabulary of the site, sliding
 * sideways as the page scrolls (CSS scroll-driven, so it only moves when the visitor does).
 * Decorative: aria-hidden, and the words are CSS generated content so they aren't page text.
 */
export function MeasureTape() {
  const words = sectionCopy.objects.tape;
  const run = [...words, ...words, ...words];
  return (
    <div className="tape" aria-hidden="true">
      <div className="tape-track">
        {run.map((word, i) => (
          <span key={i} className="tape-cell">
            <span className="tape-mark" data-mark={String((i % words.length) * 10).padStart(3, "0")} />
            <span className={i % 2 ? "tape-word tape-word-outline" : "tape-word"} data-word={word} />
          </span>
        ))}
      </div>
    </div>
  );
}
