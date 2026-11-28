import { earlierProjects, featuredProjects, sectionCopy } from "@/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ProjectRow } from "@/components/work/ProjectRow";
import { PreviewHost, type PreviewItem } from "@/components/work/ProjectPreview";
import { EarlierWork } from "@/components/work/EarlierWork";

const copy = sectionCopy.work;

export function Work() {
  // Only what the preview panel renders is serialized to the client island.
  const previews: PreviewItem[] = featuredProjects.map((p) => ({
    slug: p.slug,
    title: p.title,
    category: p.category,
    steps: p.architecture,
  }));

  return (
    <section id="work" aria-labelledby="work-heading" className="border-t border-line section-pad">
      <div className="container-page">
        <SectionHeader index={copy.index} label={copy.label} lines={[...copy.heading]} headingId="work-heading">
          <p className="text-lead mt-8 max-w-[52ch] text-mute" data-reveal>
            {copy.intro}
          </p>
        </SectionHeader>

        <PreviewHost items={previews}>
          <ol className="work-list" aria-label="Featured projects">
            {featuredProjects.map((project, i) => (
              <ProjectRow key={project.slug} project={project} index={i} />
            ))}
          </ol>
        </PreviewHost>

        <div id="earlier-work" className="earlier grid-page">
          <div className="col-span-12 md:col-span-3">
            <h3 className="label-mono text-faint" data-reveal="fade">
              <span className="text-signal">§{copy.index}.b</span> {copy.earlierLabel}
            </h3>
          </div>
          <div className="col-span-12 md:col-span-9">
            <p className="earlier-intro" data-reveal>
              {copy.earlierIntro}
            </p>
            <EarlierWork projects={earlierProjects} />
          </div>
        </div>
      </div>
    </section>
  );
}
