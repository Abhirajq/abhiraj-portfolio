import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { featuredProjects, getNextFeatured, profile, sectionCopy, type Project, type SourceKind } from "@/content";
import { pad2 as pad } from "@/lib/media";
import { buildCaseStudyStructuredData, serializeJsonLd } from "@/lib/structured-data";
import { ArchitectureFlow } from "@/components/viz/ArchitectureFlow";
import { ProjectEmblem } from "@/components/objects/ProjectEmblem";
import { CaseChapters, CaseSection } from "@/components/work/CaseSection";
import { WorkflowFigure } from "@/components/work/WorkflowFigure";
import { RevealObserver } from "@/components/ui/RevealObserver";
import { SmartLink } from "@/components/ui/SmartLink";
import { Tag } from "@/components/ui/Tag";

type Params = Promise<{ slug: string }>;

/** Only featured projects have case studies. Unknown slugs 404 (dynamicParams is unavailable with Cache Components). */
function findFeatured(slug: string): Project | undefined {
  return featuredProjects.find((p) => p.slug === slug);
}

export function generateStaticParams() {
  return featuredProjects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const project = findFeatured(slug);
  if (!project) return {};
  const url = `/work/${project.slug}`;
  return {
    title: `${project.title}: ${project.category}`,
    description: project.tagline,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      siteName: profile.name,
      title: `${project.title} · ${profile.name}`,
      description: project.tagline,
    },
    twitter: {
      card: "summary_large_image",
      title: `${project.title} · ${profile.name}`,
      description: project.tagline,
    },
  };
}

const sourceLabel: Record<SourceKind, string> = {
  resume: "Résumé",
  repository: "Repository",
  "project-docs": "Project docs",
  linkedin: "LinkedIn",
};

export default async function CaseStudyPage({ params }: { params: Params }) {
  const { slug } = await params;
  const project = findFeatured(slug);
  if (!project) notFound();

  const next = getNextFeatured(project.slug);
  // Chapters are numbered in render order, so an optional chapter (Example) doesn't leave a gap.
  let chapter = 0;
  const nextIndex = () => pad(++chapter);

  return (
    <article className="case">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildCaseStudyStructuredData(project)) }}
      />
      <header className="case-hero container-page">
        <ProjectEmblem project={project} className="case-emblem" />
        <div className="grid-page gap-y-8">
          <div className="col-span-12 md:col-span-3">
            <Link href="/#work" transitionTypes={["nav-back"]} className="case-back label-mono">
              <span aria-hidden="true">←</span> All work
            </Link>
          </div>
          <div className="col-span-12 md:col-span-9">
            <p className="label-mono enter-fade text-faint" style={{ "--i": 0 } as React.CSSProperties}>
              <span className="text-signal">§</span> {project.organization} <span aria-hidden="true">·</span>{" "}
              {project.category}
            </p>
            <ViewTransition name={`project-title-${project.slug}`} share="morph" default="none">
              <h1 className="case-title">{project.title}</h1>
            </ViewTransition>
            <p className="text-lead enter-fade mt-8 max-w-[46ch] text-mute" style={{ "--i": 1 } as React.CSSProperties}>
              {project.tagline}
            </p>
          </div>
        </div>

        <WorkflowFigure key={project.slug} slug={project.slug} />
        <div className="grid-page">
        <dl
          className="case-meta enter-fade col-span-12 md:col-span-9 md:col-start-4"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          <div>
            <dt>Organization</dt>
            <dd>{project.organization}</dd>
          </div>
          <div>
            <dt>Period</dt>
            <dd>{project.period}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{project.status}</dd>
          </div>
          <div className="case-meta-stack">
            <dt>Stack</dt>
            <dd className="flex flex-wrap gap-2">
              {project.stack.map((s) => (
                <Tag key={s}>{s}</Tag>
              ))}
            </dd>
          </div>
        </dl>
        </div>
      </header>

      <ViewTransition
        enter={{ "nav-forward": "case-enter", "nav-back": "case-enter", default: "none" }}
        exit={{ "nav-forward": "case-exit", "nav-back": "case-exit", default: "none" }}
        default="none"
      >
        <div className="container-page case-content">
          <div className="grid-page">
            {/* Above the fold on most screens: a CSS-only entrance, never gated on JS reveal (LCP). */}
            <p
              className="case-summary enter-fade col-span-12 md:col-span-9 md:col-start-4"
              style={{ "--i": 3 } as React.CSSProperties}
            >
              {project.summary}
            </p>
          </div>

          <CaseChapters>
          <CaseSection index={nextIndex()} label="Problem" title="The problem" id={`${project.slug}-problem`}>
            {project.problem.map((p, i) => (
              <p key={i} className={i === 0 ? "case-lead-para" : undefined}>
                {p}
              </p>
            ))}
          </CaseSection>

          <CaseSection index={nextIndex()} label="Approach" title="Approach" id={`${project.slug}-approach`}>
            <ol className="case-steps">
              {project.approach.map((a, i) => (
                <li key={i}>
                  <span className="case-step-index" aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                  <p>{a}</p>
                </li>
              ))}
            </ol>
          </CaseSection>

          <CaseSection index={nextIndex()} label="Architecture" title="Architecture" id={`${project.slug}-architecture`}>
            <p className="text-mute">Select a stage to see what happens there.</p>
            <ArchitectureFlow steps={project.architecture} variant="full" label={`${project.title} architecture`} />
          </CaseSection>

          {project.example && (
            <CaseSection index={nextIndex()} label="Example" title="Example" id={`${project.slug}-example`}>
              <figure className="specimen">
                <figcaption className="specimen-head">
                  <span className="label-mono text-signal">Specimen</span>
                  <span className="specimen-title">{project.example.title}</span>
                </figcaption>
                <div className="specimen-body">
                  {project.example.body.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </figure>
            </CaseSection>
          )}

          <CaseSection index={nextIndex()} label="Contribution" title="My contribution" id={`${project.slug}-contribution`}>
            <ul className="case-list">
              {project.contribution.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </CaseSection>

          <CaseSection index={nextIndex()} label="Challenges" title="Challenges" id={`${project.slug}-challenges`}>
            <ul className="case-list">
              {project.challenges.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </CaseSection>

          <CaseSection index={nextIndex()} label="Outcome" title="Outcome" id={`${project.slug}-outcome`}>
            <div className="case-outcome">
              {project.outcome.map((o, i) => (
                <p key={i}>{o}</p>
              ))}
            </div>
          </CaseSection>

          <CaseSection index={nextIndex()} label="Sources" title="Sources" id={`${project.slug}-sources`}>
            <p className="text-mute">{sectionCopy.caseStudy.sourcesIntro}</p>
            <ul className="ledger">
              {project.sources.map((s, i) => (
                <li key={i} className="ledger-row">
                  <span className="ledger-kind">{sourceLabel[s.kind]}</span>
                  <span className="ledger-note">{s.note}</span>
                </li>
              ))}
            </ul>
          </CaseSection>

          <CaseSection index={nextIndex()} label="Links" title="Links" id={`${project.slug}-links`}>
            {project.links.length > 0 ? (
              <p className="flex flex-wrap gap-3">
                {project.links.map((l) => (
                  <SmartLink key={l.href} href={l.href} className="btn btn-ghost">
                    {l.label}
                  </SmartLink>
                ))}
              </p>
            ) : (
              <p className="text-mute">{sectionCopy.caseStudy.privateSource}</p>
            )}
          </CaseSection>
          </CaseChapters>
        </div>
      </ViewTransition>

      {/* Stretched link: the link wraps only the title (its name is the visible title, inside a nav
          labelled "Next case study"); its ::after covers the block so the whole area stays clickable. */}
      <nav aria-label="Next case study" className="next-case">
        <div className="next-case-body container-page">
          <ProjectEmblem project={next} className="next-case-emblem" />
          <span className="label-mono text-faint">Next case study</span>
          <Link
            href={`/work/${next.slug}`}
            prefetch
            transitionTypes={["nav-forward"]}
            className="next-case-link"
            data-cursor="Next"
            aria-describedby={`${project.slug}-next-tagline`}
          >
            <span className="next-case-title">{next.title}</span>
          </Link>
          <span id={`${project.slug}-next-tagline`} className="next-case-tagline">
            {next.tagline}
          </span>
          <span className="next-case-arrow" aria-hidden="true">
            →
          </span>
        </div>
      </nav>
      <RevealObserver />
    </article>
  );
}
