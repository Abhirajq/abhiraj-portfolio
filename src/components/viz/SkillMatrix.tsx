"use client";

import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { evidenceSources, skillGroups } from "@/content/skills";
import type { EvidenceId, Skill } from "@/content/types";
import { SmartLink } from "@/components/ui/SmartLink";

type Status = "used" | "resume" | "none";
type Kind = "Project" | "Role" | "Coursework" | "Résumé";

function kindOf(id: EvidenceId): Kind {
  if (id === "resume") return "Résumé";
  if (id === "education") return "Coursework";
  if (id.startsWith("role-")) return "Role";
  return "Project";
}

const COLUMN_GROUP: Record<Kind, string> = {
  Project: "Projects",
  Role: "Roles",
  Coursework: "Other",
  Résumé: "Other",
};

function statusOf(skill: Skill, id: EvidenceId): Status {
  if (!skill.evidence.includes(id)) return "none";
  return id === "resume" ? "resume" : "used";
}

function cellText(status: Status, label: string): string {
  if (status === "used") return `Used in ${label}`;
  if (status === "resume") return "Listed on résumé";
  return "Not used";
}

const sourceById = new Map(evidenceSources.map((s) => [s.id, s]));

/** Header groups over contiguous columns (Projects | Roles | Other). */
const columnGroups = evidenceSources.reduce<{ label: string; span: number }[]>((acc, s) => {
  const label = COLUMN_GROUP[kindOf(s.id)];
  const last = acc[acc.length - 1];
  if (last && last.label === label) last.span += 1;
  else acc.push({ label, span: 1 });
  return acc;
}, []);

const allSkills = skillGroups.flatMap((g) => g.skills);
const rowIndex = new Map(allSkills.map((s, i) => [s.name, i]));

/** Evidence for a skill, demonstrated uses first and the résumé last. */
function orderedEvidence(skill: Skill) {
  return [...skill.evidence]
    .sort((a, b) => Number(a === "resume") - Number(b === "resume"))
    .map((id) => sourceById.get(id))
    .filter((s): s is (typeof evidenceSources)[number] => s !== undefined);
}

function summary(skill: Skill): string {
  const used = skill.evidence.filter((id) => id !== "resume").map((id) => sourceById.get(id)?.label ?? id);
  const onResume = skill.evidence.includes("resume");
  if (used.length === 0) return `${skill.name}: listed on résumé only.`;
  return `${skill.name}: used in ${used.length} ${used.length === 1 ? "place" : "places"}, ${used.join(", ")}${onResume ? ". Also listed on résumé." : "."}`;
}

function Legend() {
  return (
    <ul role="list" className="flex flex-wrap gap-x-8 gap-y-2 data-mono text-mute">
      <li className="inline-flex items-center gap-2.5">
        <span aria-hidden="true" className="matrix-dot" data-status="used" />
        Used in a project, role or coursework
      </li>
      <li className="inline-flex items-center gap-2.5">
        <span aria-hidden="true" className="matrix-dot" data-status="resume" />
        Listed on résumé
      </li>
    </ul>
  );
}

interface RowProps {
  skill: Skill;
  selected: boolean;
  register: (name: string, el: HTMLButtonElement | null) => void;
  onActivate: (skill: Skill) => void;
  onKey: (e: KeyboardEvent<HTMLButtonElement>, name: string) => void;
}

/** Memoized so a selection change re-renders two rows, not every cell in the table. */
const SkillRow = memo(function SkillRow({ skill, selected, register, onActivate, onKey }: RowProps) {
  const r = rowIndex.get(skill.name) ?? 0;
  return (
    <tr data-selected={selected ? "true" : undefined}>
      <th scope="row" className="matrix-rowhead">
        <button
          ref={(el) => register(skill.name, el)}
          type="button"
          className="matrix-skill"
          aria-pressed={selected}
          tabIndex={selected ? 0 : -1}
          onClick={() => onActivate(skill)}
          onKeyDown={(e) => onKey(e, skill.name)}
        >
          {skill.name}
        </button>
      </th>
      {evidenceSources.map((s, c) => {
        const status = statusOf(skill, s.id);
        return (
          <td key={s.id} data-col={s.id}>
            <span
              aria-hidden="true"
              className="matrix-dot"
              data-status={status}
              style={{ "--r": r, "--c": c } as CSSProperties}
            />
            <span className="sr-only">{cellText(status, s.label)}</span>
          </td>
        );
      })}
    </tr>
  );
});

/**
 * Skills × evidence. Desktop: a real table with a crosshair highlight and a detail panel for the
 * selected skill (row headers are toggle buttons with roving focus: arrow keys, Home, End).
 * Small screens: grouped lists with evidence chips. No percentages, no bars.
 *
 * The crosshair is written straight to DOM attributes via event delegation (no React state),
 * so moving the pointer never re-renders the table.
 */
export function SkillMatrix() {
  const [selected, setSelected] = useState(allSkills[0].name);
  /** Live-region text: set only on explicit activation (click, Enter, Space), never on arrow-key moves. */
  const [announcement, setAnnouncement] = useState("");
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const tableRef = useRef<HTMLTableElement>(null);

  const selectedSkill = allSkills.find((s) => s.name === selected) ?? allSkills[0];
  const evidence = orderedEvidence(selectedSkill);
  const usedCount = selectedSkill.evidence.filter((id) => id !== "resume").length;
  const onResume = selectedSkill.evidence.includes("resume");

  // Stable callbacks so memoized rows don't re-render on unrelated state changes.
  const register = useCallback((name: string, el: HTMLButtonElement | null) => {
    if (el) buttons.current.set(name, el);
    else buttons.current.delete(name);
  }, []);

  const onActivate = useCallback((skill: Skill) => {
    setSelected(skill.name);
    setAnnouncement(summary(skill));
  }, []);

  const onKey = useCallback((e: KeyboardEvent<HTMLButtonElement>, name: string) => {
    const i = rowIndex.get(name) ?? 0;
    const keys: Record<string, number> = {
      ArrowDown: i + 1,
      ArrowUp: i - 1,
      Home: 0,
      End: allSkills.length - 1,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const next = allSkills[Math.min(allSkills.length - 1, Math.max(0, keys[e.key]))].name;
    setSelected(next);
    buttons.current.get(next)?.focus();
  }, []);

  // Crosshair via delegation: highlight the hovered/focused row and the hovered column.
  useEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    let row: HTMLTableRowElement | null = null;
    let col: string | null = null;

    const setRow = (next: HTMLTableRowElement | null) => {
      if (next === row) return;
      row?.removeAttribute("data-row-hl");
      next?.setAttribute("data-row-hl", "true");
      row = next;
    };
    const setCol = (next: string | null) => {
      if (next === col) return;
      if (col) table.querySelectorAll(`[data-col="${col}"]`).forEach((el) => el.removeAttribute("data-col-hl"));
      if (next) table.querySelectorAll(`[data-col="${next}"]`).forEach((el) => el.setAttribute("data-col-hl", "true"));
      col = next;
    };
    const sync = () => {
      if (row || col) table.setAttribute("data-hovering", "true");
      else table.removeAttribute("data-hovering");
    };

    const onOver = (e: Event) => {
      const target = e.target as Element;
      const cell = target.closest("td[data-col], th[data-col]");
      const tr = target.closest("tbody tr");
      setRow(tr && tr.querySelector(".matrix-skill") ? (tr as HTMLTableRowElement) : null);
      setCol(cell?.getAttribute("data-col") ?? null);
      sync();
    };
    const onLeave = () => {
      setRow(null);
      setCol(null);
      sync();
    };
    const onFocusIn = (e: Event) => {
      const tr = (e.target as Element).closest("tbody tr");
      setRow(tr as HTMLTableRowElement | null);
      sync();
    };

    table.addEventListener("pointerover", onOver, { passive: true });
    table.addEventListener("pointerleave", onLeave);
    table.addEventListener("focusin", onFocusIn);
    table.addEventListener("focusout", onLeave);
    return () => {
      table.removeEventListener("pointerover", onOver);
      table.removeEventListener("pointerleave", onLeave);
      table.removeEventListener("focusin", onFocusIn);
      table.removeEventListener("focusout", onLeave);
    };
  }, []);

  const columnCount = evidenceSources.length + 1;

  return (
    <div>
      <div className="mb-10" data-reveal="fade">
        <Legend />
      </div>

      {/* ≥ lg: matrix + detail panel */}
      <div className="hidden lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-14">
        <table ref={tableRef} className="matrix" data-reveal="fade">
          <caption className="sr-only">
            Skills by where they were used: projects, roles, coursework and the résumé. Row headers are buttons; use the
            arrow keys to move between skills.
          </caption>
          <colgroup>
            <col className="matrix-col-skill" />
            {evidenceSources.map((s) => (
              <col key={s.id} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <td />
              {columnGroups.map((g, i) => (
                <th key={`${i}-${g.label}`} scope="colgroup" colSpan={g.span} className="matrix-colgroup">
                  {g.label}
                </th>
              ))}
            </tr>
            <tr>
              <th scope="col" className="matrix-corner">
                Skill
              </th>
              {evidenceSources.map((s) => (
                <th key={s.id} scope="col" title={s.label} className="matrix-colhead" data-col={s.id}>
                  <span aria-hidden="true">{s.short}</span>
                  <span className="sr-only">{s.label}</span>
                </th>
              ))}
            </tr>
          </thead>
          {skillGroups.map((group) => (
            <tbody key={group.id}>
              <tr>
                <th scope="rowgroup" colSpan={columnCount} className="matrix-group">
                  {group.label}
                </th>
              </tr>
              {group.skills.map((skill) => (
                <SkillRow
                  key={skill.name}
                  skill={skill}
                  selected={skill.name === selected}
                  register={register}
                  onActivate={onActivate}
                  onKey={onKey}
                />
              ))}
            </tbody>
          ))}
        </table>

        <aside aria-label="Selected skill" className="matrix-panel" data-reveal="fade">
          <p className="label-mono text-faint">Selected skill</p>
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
          <p className="mt-3 text-h3 text-paper">{selectedSkill.name}</p>
          <p className="data-mono mt-2 text-mute">
            {usedCount === 0
              ? "Listed on résumé only"
              : `Used in ${usedCount} ${usedCount === 1 ? "place" : "places"}${onResume ? " · on résumé" : ""}`}
          </p>
          <ul role="list" className="mt-6 border-t border-line">
            {evidence.map((src) => (
              <li key={src.id} className="border-b border-line">
                <SmartLink
                  href={src.href}
                  className="matrix-evidence group flex items-baseline justify-between gap-4 py-3"
                  showArrow={false}
                >
                  <span className="min-w-0">
                    <span className="label-mono block text-faint">{kindOf(src.id)}</span>
                    <span className="mt-1 block text-[0.9375rem] leading-snug text-paper">{src.label}</span>
                  </span>
                  <span aria-hidden="true" className="shrink-0 text-signal transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </SmartLink>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[0.8125rem] leading-relaxed text-faint">
            Select a skill in the table to see where it was used.
          </p>
        </aside>
      </div>

      {/* < lg: grouped lists with evidence chips */}
      <div className="space-y-12 lg:hidden">
        {skillGroups.map((group, gi) => (
          <div key={group.id} data-reveal style={{ "--i": gi % 3 } as CSSProperties}>
            <h3 className="label-mono text-faint">{group.label}</h3>
            <ul role="list" className="mt-4 border-t border-line">
              {group.skills.map((skill) => (
                <li key={skill.name} className="border-b border-line py-4">
                  <p className="font-semibold leading-snug [font-stretch:90%]">{skill.name}</p>
                  <ul role="list" aria-label={`Evidence for ${skill.name}`} className="mt-2.5 flex flex-wrap gap-1.5">
                    {orderedEvidence(skill).map((src) => {
                      const status: Status = src.id === "resume" ? "resume" : "used";
                      return (
                        <li key={src.id} className="matrix-chip" data-status={status}>
                          <span aria-hidden="true" className="matrix-dot" data-status={status} />
                          {src.label}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
