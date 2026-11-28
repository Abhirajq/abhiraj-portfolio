import type { ReactNode } from "react";

interface Props {
  index: string;
  label: string;
  title: string;
  id: string;
  children: ReactNode;
}

/** A case-study chapter: mono index in the left margin, h2 and content on the right. */
export function CaseSection({ index, label, title, id, children }: Props) {
  return (
    <section aria-labelledby={id} className="case-section grid-page">
      <p className="label-mono col-span-12 pb-4 text-faint md:col-span-3 md:pb-0 md:pt-2" data-reveal="fade">
        <span className="text-signal">{index}</span> <span aria-hidden="true">—</span> {label}
      </p>
      <div className="col-span-12 md:col-span-9" data-reveal>
        <h2 id={id} className="case-h2">
          {title}
        </h2>
        <div className="case-body">{children}</div>
      </div>
    </section>
  );
}
