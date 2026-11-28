import type { CSSProperties } from "react";
import { recognition, sectionCopy } from "@/content";
import type { Recognition as RecognitionItem } from "@/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { PublicationSeal } from "@/components/objects/PublicationSeal";
import { formatMonth, isMachineDate, splitRange } from "@/lib/format";

const KIND_LABEL: Record<RecognitionItem["kind"], string> = {
  publication: "Publication",
  milestone: "Milestone",
  education: "Education",
};

/** Renders "2025-04" or "2022 – 2026" with <time> elements for every machine-readable part. */
function DateText({ value }: { value: string }) {
  const parts = splitRange(value);
  return (
    <>
      {parts.map((part, i) => (
        <span key={`${i}-${part}`}>
          {i > 0 && " – "}
          {isMachineDate(part) ? <time dateTime={part}>{formatMonth(part)}</time> : part}
        </span>
      ))}
    </>
  );
}

function RecordLine({ index, item }: { index: number; item: RecognitionItem }) {
  return (
    <p className="label-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-faint">
      <span className="text-signal">{String(index).padStart(2, "0")}</span>
      <span aria-hidden="true" className="h-px w-6 bg-line-strong" />
      <span>{KIND_LABEL[item.kind]}</span>
      <span aria-hidden="true">·</span>
      <span>
        <DateText value={item.date} />
      </span>
    </p>
  );
}

export function Recognition() {
  const publication = recognition.find((r) => r.kind === "publication");
  const others = recognition.filter((r) => r !== publication);

  return (
    <section
      id="recognition"
      aria-labelledby="recognition-heading"
      className="border-t border-line section-pad"
    >
      <div className="container-page">
        <SectionHeader
          index={sectionCopy.recognition.index}
          label={sectionCopy.recognition.label}
          lines={[...sectionCopy.recognition.heading]}
          headingId="recognition-heading"
        />

        <div className="grid-page mt-16 gap-y-12 md:mt-24">
          {publication && (
            <article
              aria-labelledby="recognition-publication"
              className="rec-lead col-span-12 lg:col-span-7"
              data-reveal
            >
              <RecordLine index={1} item={publication} />
              <h3 id="recognition-publication" className="rec-title mt-8">
                <span aria-hidden="true" className="rec-quote rec-quote-open">
                  “
                </span>
                <cite className="not-italic">{publication.title}</cite>
                <span aria-hidden="true" className="rec-quote">
                  ”
                </span>
              </h3>
              <dl className="mt-8 grid gap-x-8 gap-y-1 border-t border-line pt-5 sm:grid-cols-[auto_1fr]">
                <dt className="label-mono pt-1.5 text-faint">Published in</dt>
                <dd className="text-lead text-paper">{publication.context}</dd>
                <dt className="label-mono mt-3 pt-0.5 text-faint sm:mt-0">Type</dt>
                <dd className="text-mute">{publication.detail}</dd>
              </dl>
              <div className="rec-seal">
                <PublicationSeal item={publication} />
              </div>
            </article>
          )}

          <div className="col-span-12 lg:col-span-4 lg:col-start-9">
            {others.map((item, i) => (
              <article
                key={`${i}-${item.title}`}
                aria-labelledby={`recognition-item-${i}`}
                className="rec-item border-t border-line py-8 first:pt-8 lg:first:border-t-0 lg:first:pt-1"
                data-reveal
                style={{ "--i": i + 1 } as CSSProperties}
              >
                <RecordLine index={i + 2} item={item} />
                <h3
                  id={`recognition-item-${i}`}
                  className="mt-4 text-[1.375rem] font-semibold leading-tight [font-stretch:85%]"
                >
                  {item.title}
                </h3>
                <p className="mt-1 text-mute">{item.context}</p>
                <p className="mt-4 text-[0.9375rem] leading-relaxed text-mute">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
