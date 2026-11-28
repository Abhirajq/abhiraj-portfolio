import Link from "next/link";
import { cacheLife } from "next/cache";
import type { CSSProperties } from "react";
import { projects, roles, sectionCopy, timeline } from "@/content";
import type { Project } from "@/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Tag } from "@/components/ui/Tag";
import { StepList } from "@/components/experience/StepList";
import { formatMonth, roleDuration, toIsoMonth } from "@/lib/format";

/** Current month for the running duration of the present role. Cached daily. */
async function getCurrentMonth() {
  "use cache";
  cacheLife("days");
  return toIsoMonth(new Date());
}

const vars = (i: number) => ({ "--i": i }) as CSSProperties;
const copy = sectionCopy.experience;

export async function Experience() {
  const now = await getCurrentMonth();

  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="border-t border-line section-pad"
    >
      <div className="container-page">
        <SectionHeader index={copy.index} label={copy.label} lines={[...copy.heading]} headingId="experience-heading">
          <p className="measure mt-8 text-lead text-mute" data-reveal style={vars(2)}>
            {copy.intro}
          </p>
        </SectionHeader>

        <ol role="list" className="exp-roles mt-16 md:mt-24">
          {roles.map((role) => {
            const current = role.end === null;
            const duration = roleDuration(role.start, role.end, now);
            const related = role.projects
              .map((slug) => projects.find((p) => p.slug === slug))
              .filter((p): p is Project => p !== undefined);
            const titleId = `${role.id}-title`;

            return (
              <li key={role.id} className="exp-role grid-page" data-current={current ? "true" : "false"}>
                {/* Rail + node for small screens span the whole entry. */}
                <span aria-hidden="true" className="exp-rail md:hidden">
                  <span className="exp-rail-fill" />
                </span>
                <span aria-hidden="true" className="exp-node md:hidden" />

                <div className="col-span-12 pl-8 md:col-span-3 md:pl-0">
                  <div className="exp-period pb-5 md:pb-0" data-reveal="fade">
                    <p className="data-mono text-paper">
                      <time dateTime={role.start}>{formatMonth(role.start)}</time>
                      {" – "}
                      {role.end ? <time dateTime={role.end}>{formatMonth(role.end)}</time> : "Present"}
                    </p>
                    {duration && <p className="data-mono text-faint">{duration}</p>}
                    {current && (
                      <p className="label-mono mt-3 inline-flex items-center gap-2.5 text-signal">
                        <span aria-hidden="true" className="exp-live" />
                        Current role
                      </p>
                    )}
                  </div>
                </div>

                <article aria-labelledby={titleId} className="exp-entry col-span-12 pl-8 md:col-span-9 md:pl-12 lg:col-span-8">
                  <span aria-hidden="true" className="exp-rail hidden md:block">
                    <span className="exp-rail-fill" />
                  </span>
                  <span aria-hidden="true" className="exp-node hidden md:block" />

                  <header data-reveal>
                    <p className="label-mono text-faint">{role.organization}</p>
                    <h3 id={titleId} className="mt-2 text-h3">
                      {role.title}
                    </h3>
                  </header>
                  <p className="measure mt-4 text-lead text-mute" data-reveal style={vars(1)}>
                    {role.summary}
                  </p>

                  <StepList id={`${role.id}-steps`} steps={role.points} initial={3} />

                  <div className="mt-10 flex flex-wrap gap-x-12 gap-y-6" data-reveal>
                    <div>
                      <p className="label-mono text-faint">Stack</p>
                      <ul role="list" className="mt-3 flex flex-wrap gap-2">
                        {role.stack.map((s) => (
                          <li key={s}>
                            <Tag>{s}</Tag>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {related.length > 0 && (
                      <div>
                        <p className="label-mono text-faint">Related work</p>
                        <ul role="list" className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                          {related.map((p) => (
                            <li key={p.slug}>
                              <Link
                                href={`/work/${p.slug}`}
                                prefetch
                                className="exp-related link-underline inline-flex items-center gap-2 py-0.5 text-paper"
                              >
                                {p.title}
                                <span aria-hidden="true" className="text-signal">
                                  →
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ol>

        <div className="mt-24 border-t border-line pt-10 md:mt-32">
          <div className="grid-page gap-y-3">
            <h3 className="label-mono col-span-12 text-faint md:col-span-3" data-reveal="fade">
              Milestones
            </h3>
            <p className="col-span-12 text-mute md:col-span-9" data-reveal="fade">
              {copy.milestonesIntro}
            </p>
          </div>
          <ol role="list" className="exp-milestones mt-10">
            {timeline.map((event, i) => (
              <li key={`${i}-${event.date}`} className="exp-milestone" data-kind={event.kind} data-reveal style={vars(i)}>
                <span aria-hidden="true" className="exp-milestone-node" />
                <time dateTime={event.date} className="data-mono text-signal">
                  {formatMonth(event.date)}
                </time>
                <p className="mt-2 font-semibold leading-snug [font-stretch:90%]">{event.label}</p>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-mute">{event.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
