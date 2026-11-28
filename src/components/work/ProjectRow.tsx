import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import type { Project } from "@/content/types";
import { Tag } from "@/components/ui/Tag";

/**
 * One featured project as an editorial row. Stretched-link pattern: the link wraps only the
 * title (so its accessible name is exactly the visible title) and its ::after covers the row,
 * keeping the whole row clickable. The tagline describes the link.
 */
export function ProjectRow({ project, index }: { project: Project; index: number }) {
  const { slug, title, organization, category, period, tagline, stack, confidential, status } = project;
  const taglineId = `work-${slug}-tagline`;

  return (
    <li className="work-row" data-reveal data-preview-slug={slug} style={{ "--i": index } as CSSProperties}>
      <div className="work-row-body">
        <span className="work-row-index" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>

        <div className="work-row-main">
          <p className="work-row-meta">
            {organization}
            <span aria-hidden="true" className="text-line-strong">
              {" "}
              /{" "}
            </span>
            {category}
            <span aria-hidden="true" className="text-line-strong">
              {" "}
              /{" "}
            </span>
            {period}
          </p>
          <h3 className="work-row-heading">
            <Link
              href={`/work/${slug}`}
              prefetch
              transitionTypes={["nav-forward"]}
              className="work-row-link"
              data-cursor="Open case"
              aria-describedby={taglineId}
            >
              <ViewTransition name={`project-title-${slug}`} share="morph" default="none">
                <span className="work-row-title">{title}</span>
              </ViewTransition>
            </Link>
          </h3>
          <p id={taglineId} className="work-row-tagline">
            {tagline}
          </p>
        </div>

        <div className="work-row-aside">
          <span className="work-row-tags">
            {confidential && <Tag tone="signal">{status}</Tag>}
            {stack.slice(0, 4).map((s) => (
              <Tag key={s}>{s}</Tag>
            ))}
          </span>
          <span className="work-row-arrow" aria-hidden="true">
            →
          </span>
        </div>
      </div>
    </li>
  );
}
