import type { CSSProperties } from "react";
import { sectionCopy } from "@/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SkillMatrix } from "@/components/viz/SkillMatrix";

const copy = sectionCopy.skills;

export function Skills() {
  return (
    <section id="skills" aria-labelledby="skills-heading" className="border-t border-line section-pad">
      <div className="container-page">
        <SectionHeader index={copy.index} label={copy.label} lines={[...copy.heading]} headingId="skills-heading">
          <p className="measure mt-8 text-lead text-mute" data-reveal style={{ "--i": 2 } as CSSProperties}>
            {copy.intro}
          </p>
        </SectionHeader>
        <div className="mt-16 md:mt-20">
          <SkillMatrix />
        </div>
      </div>
    </section>
  );
}
