import type { CSSProperties } from "react";
import type { Project } from "@/content/types";
import { ArchitectureFlow } from "@/components/viz/ArchitectureFlow";
import { SmartLink } from "@/components/ui/SmartLink";
import { Tag } from "@/components/ui/Tag";
import { Disclosure } from "@/components/work/Disclosure";

/**
 * Personal projects as an accordion (APG pattern: heading > button[aria-expanded]).
 * Panel content is server-rendered; only the open/closed state lives in the client Disclosure.
 * Without JS every panel is open (see .earlier-panel in work.css).
 */
export function EarlierWork({ projects }: { projects: Project[] }) {
  return (
    <ul className="earlier-list">
      {projects.map((p, i) => (
        <li key={p.slug} className="earlier-item-wrap" data-reveal style={{ "--i": i } as CSSProperties}>
          <Disclosure
            id={`earlier-${p.slug}`}
            title={p.title}
            meta={
              <>
                {p.category} <span aria-hidden="true">·</span> {p.period}
              </>
            }
            status={p.status}
          >
            <p className="earlier-summary">{p.summary}</p>
            <ArchitectureFlow steps={p.architecture} variant="full" label={`${p.title} pipeline`} />
            <dl className="earlier-facts">
              <div>
                <dt>Outcome</dt>
                <dd>{p.outcome.join(" ")}</dd>
              </div>
              {p.challenges.length > 0 && (
                <div>
                  <dt>Challenge</dt>
                  <dd>{p.challenges.join(" ")}</dd>
                </div>
              )}
              <div>
                <dt>Stack</dt>
                <dd className="flex flex-wrap gap-2">
                  {p.stack.map((s) => (
                    <Tag key={s}>{s}</Tag>
                  ))}
                </dd>
              </div>
            </dl>
            {p.links.length > 0 && (
              <p className="flex flex-wrap gap-3">
                {p.links.map((l) => (
                  <SmartLink key={l.href} href={l.href} className="btn btn-ghost min-h-0 max-w-full whitespace-normal px-4 py-2 text-left">
                    {l.label}
                  </SmartLink>
                ))}
              </p>
            )}
          </Disclosure>
        </li>
      ))}
    </ul>
  );
}
