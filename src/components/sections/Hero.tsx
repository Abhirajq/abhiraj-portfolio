import type { CSSProperties } from "react";
import { profile } from "@/content";
import { availabilityStart } from "@/lib/format";
import { getCurrentMonth } from "@/lib/current-month";
import { HashLink } from "@/components/ui/HashLink";
import { Magnetic } from "@/components/ui/Magnetic";
import { TrajectoryField } from "@/components/viz/TrajectoryField";

/**
 * §00 Hero. The headline is server-rendered and animated with CSS only (it is the LCP
 * element). The trajectory canvas starts once the headline has landed: behind the content
 * from 64rem, as its own band between the copy and the readout below that.
 */
export async function Hero() {
  const words = profile.headline.split(" ");
  const last = words.length - 1;
  const availability = profile.availability;
  const start = availability ? availabilityStart(availability.from, await getCurrentMonth()) : null;

  return (
    <section id="hero" aria-labelledby="hero-heading" className="hero">
      <div className="container-page hero-body">
        {start && (
          <HashLink href="#contact" className="hero-status label-mono enter-fade" style={{ "--i": 0 } as CSSProperties}>
            <span aria-hidden="true" className="status-dot" />
            <span>Open to work</span>
            <span aria-hidden="true" className="hero-status-sep">·</span>
            <span className="sr-only">, </span>
            <span className="text-mute">{start.now ? "available now" : `from ${start.month}`}</span>
          </HashLink>
        )}
        <h1 id="hero-heading" tabIndex={-1} className="hero-heading">
          <span className="hero-kicker label-mono enter-fade">
            <span className="text-paper">{profile.name}</span>
            <span aria-hidden="true" className="hero-kicker-rule" />
            <span className="sr-only">, </span>
            <span>{profile.role}</span>
            <span className="sr-only">. </span>
          </span>
          <span className="hero-title">
            {words.map((word, i) => (
              <span
                key={`${i}-${word}`}
                className={`line enter-rise ${i === last ? "hero-accent" : ""}`}
                style={{ "--i": i } as CSSProperties}
              >
                <span>{word}</span>
              </span>
            ))}
          </span>
        </h1>

        <div className="hero-intro">
          <p className="text-lead measure text-mute enter-fade" style={{ "--i": 1 } as CSSProperties}>
            {profile.lead}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3 enter-fade" style={{ "--i": 2 } as CSSProperties}>
            <Magnetic>
              <HashLink href="#work" className="btn btn-primary" data-cursor="Scroll">
                See the work
                <span aria-hidden="true">↓</span>
              </HashLink>
            </Magnetic>
            <a href={profile.resume.href} download={profile.resume.fileName} className="btn btn-ghost">
              Résumé (PDF)
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </div>

      {/* No opacity/transform on .hero-foot: it would create a stacking context and lift the canvas above the text. */}
      <div className="container-page hero-foot">
        <dl className="hero-readout enter-fade" style={{ "--i": 3 } as CSSProperties}>
          {profile.readout.map((item) => (
            <div key={item.label} className="hero-readout-item">
              <dt className="label-mono text-faint">{item.label}</dt>
              <dd className="data-mono text-paper">{item.value}</dd>
            </div>
          ))}
        </dl>
        <TrajectoryField />
      </div>
    </section>
  );
}
