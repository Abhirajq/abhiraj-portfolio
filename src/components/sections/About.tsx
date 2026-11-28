import type { CSSProperties } from "react";
import { about, sectionCopy } from "@/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TaskAnatomy } from "@/components/objects/TaskAnatomy";

const stagger = (i: number) => ({ "--i": i }) as CSSProperties;

/** Split "A sentence. Another sentence." into its first sentence and the rest. */
function splitStatement(text: string): [string, string] {
  const at = text.indexOf(". ");
  return at === -1 ? [text, ""] : [text.slice(0, at + 1), text.slice(at + 2)];
}

/** §01 About: narrative, operating principles (each with its source), and core strengths. */
export function About() {
  const [claim, evidence] = splitStatement(about.statement);

  // The only section without a top rule: it follows the hero, whose readout strip already ends in one.
  return (
    <section id="about" aria-labelledby="about-heading" className="section-pad">
      <div className="container-page">
        <SectionHeader
          index={sectionCopy.about.index}
          label={sectionCopy.about.label}
          lines={[...sectionCopy.about.heading]}
          headingId="about-heading"
        />

        <div className="grid-page mt-16 gap-y-12 md:mt-24">
          <div className="col-span-12 md:col-span-6">
            <p className="about-statement" data-reveal>
              <span className="text-mute">{claim}</span> <span className="text-paper">{evidence}</span>
            </p>
            <TaskAnatomy className="mt-12 max-w-[36rem] md:mt-16" />
          </div>
          <div className="col-span-12 space-y-6 md:col-span-6 lg:col-span-5 lg:col-start-8">
            {about.paragraphs.map((para, i) => (
              <p key={i} className="measure text-mute" data-reveal style={stagger(i)}>
                {para}
              </p>
            ))}
          </div>
        </div>

        <div className="grid-page mt-24 gap-y-8 md:mt-36">
          <h3 className="label-mono col-span-12 text-faint md:col-span-3 md:pt-8" data-reveal="fade">
            Operating principles
          </h3>
          <ol className="about-principles col-span-12 md:col-span-9">
            {about.principles.map((p, i) => (
              <li key={`${i}-${p.title}`} className="about-principle" data-reveal style={stagger(i)}>
                <span aria-hidden="true" className="about-principle-index data-mono">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h4 className="about-principle-title">{p.title}</h4>
                <div className="about-principle-body">
                  <p className="text-mute">{p.body}</p>
                  <p className="about-principle-src">
                    <span className="text-signal">src</span>
                    <span aria-hidden="true">:</span>
                    <span className="sr-only">Source:</span> {p.source}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="grid-page mt-24 gap-y-8 md:mt-36">
          <h3 className="label-mono col-span-12 text-faint md:col-span-3 md:pt-6" data-reveal="fade">
            Core strengths
          </h3>
          <ul className="about-strengths col-span-12 md:col-span-9">
            {about.strengths.map((s, i) => (
              <li key={`${i}-${s.title}`} className="about-strength" data-reveal="fade" style={stagger(i)}>
                <span aria-hidden="true" className="label-mono text-signal">
                  {String.fromCharCode(65 + i)}
                </span>
                <h4 className="about-strength-title">{s.title}</h4>
                <p className="text-[0.9375rem] leading-relaxed text-mute">{s.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
