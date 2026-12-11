import type { CSSProperties } from "react";
import { profile, sectionCopy } from "@/content";
import { ContactForm } from "@/components/contact/ContactForm";
import { CopyEmail } from "@/components/contact/CopyEmail";
import { SmartLink } from "@/components/ui/SmartLink";
import { SignalScope } from "@/components/objects/SignalScope";
import { availabilityStart } from "@/lib/format";
import { getCurrentMonth } from "@/lib/current-month";

const EMAIL_TEXT_ID = "contact-email-address";
const copy = sectionCopy.contact;

export async function Contact() {
  const availability = profile.availability;
  const start = availability ? availabilityStart(availability.from, await getCurrentMonth()) : null;
  const channels = [
    profile.links.linkedin,
    profile.links.github,
  ];

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="contact-section relative border-t border-line section-pad"
    >
      <div className="container-page">
        <header className="grid-page gap-y-6">
          <p className="label-mono col-span-12 flex items-center gap-3 text-faint md:col-span-3 md:pt-6" data-reveal="fade">
            <span className="text-signal">§{copy.index}</span>
            <span aria-hidden="true" className="h-px w-8 bg-line-strong" />
            <span>{copy.label}</span>
          </p>
          <div className="contact-heading-block col-span-12 md:col-span-9">
            <h2 id="contact-heading" tabIndex={-1} className="contact-title" data-reveal="mask">
              <span className="line" style={{ "--i": 0 } as CSSProperties}>
                <span>
                  Let&rsquo;s <span className="contact-title-wide">talk</span>
                  <span className="text-signal">.</span>
                </span>
              </span>
            </h2>
            <p className="contact-lead text-lead measure mt-8 text-mute lg:max-w-[56%]" data-reveal style={{ "--i": 2 } as CSSProperties}>
              {copy.lead}
            </p>
            <SignalScope className="contact-scope" />
          </div>
        </header>

        <div className="grid-page mt-[clamp(4rem,8vw,7rem)] gap-y-16">
          <aside aria-label="Direct contact" className="col-span-12 md:col-span-4 lg:col-span-3" data-reveal>
            <dl className="divide-y divide-line border-y border-line">
              {start && (
                <div className="py-5">
                  <dt className="label-mono text-faint">Availability</dt>
                  <dd className="mt-2 flex items-center gap-2.5 text-[1.0625rem] text-paper">
                    <span aria-hidden="true" className="status-dot" />
                    {start.now ? "Open to work, available now" : `Open to work from ${start.month}`}
                  </dd>
                </div>
              )}
              <div className="py-5">
                <dt className="label-mono text-faint">Email</dt>
                <dd className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <a
                    id={EMAIL_TEXT_ID}
                    href={`mailto:${profile.email}`}
                    className="link-underline break-all text-[1.0625rem] text-paper"
                  >
                    {profile.email}
                  </a>
                  <CopyEmail email={profile.email} targetId={EMAIL_TEXT_ID} />
                </dd>
              </div>
              {channels.map((c) => (
                <div key={c.label} className="py-5">
                  <dt className="label-mono text-faint">{c.label}</dt>
                  <dd className="mt-2">
                    <SmartLink href={c.href} className="link-underline text-[1.0625rem] text-paper">
                      {c.handle}
                    </SmartLink>
                  </dd>
                </div>
              ))}
              <div className="py-5">
                <dt className="label-mono text-faint">Résumé</dt>
                <dd className="mt-2">
                  <a
                    href={profile.resume.href}
                    download={profile.resume.fileName}
                    className="link-underline text-[1.0625rem] text-paper"
                  >
                    Download PDF <span aria-hidden="true">↓</span>
                  </a>
                </dd>
              </div>
            </dl>
          </aside>

          <div className="col-span-12 md:col-span-8 lg:col-span-8 lg:col-start-5" data-reveal style={{ "--i": 1 } as CSSProperties}>
            <h3 className="label-mono mb-10 text-faint">Or leave a message</h3>
            <ContactForm email={profile.email} />
          </div>
        </div>
      </div>
    </section>
  );
}
