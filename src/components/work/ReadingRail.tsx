"use client";

import { useEffect, useRef, useState } from "react";

type Chapter = { id: string; title: string };

export function ReadingRail({ chapters }: { chapters: Chapter[] }) {
  const [current, setCurrent] = useState(chapters[0]?.id);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const headings = chapters.map(({ id }) => document.getElementById(id));
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = Math.max(100, window.innerHeight * 0.25);
      let visible = chapters[0]?.id;
      for (const heading of headings) {
        if (!heading || heading.getBoundingClientRect().top > line) break;
        visible = heading.id;
      }
      setCurrent(visible);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [chapters]);

  const links = <ol>{chapters.map(({ id, title }) => (
    <li key={id}><a href={`#${id}`} aria-current={current === id ? "location" : undefined}
      onClick={() => { if (menu.current) menu.current.open = false; }}>
      {title}
    </a></li>
  ))}</ol>;

  return (
    <nav aria-label="Case study chapters" className="reading-rail">
      <div className="rail-desktop"><p className="label-mono">On this page</p>{links}</div>
      <details ref={menu} className="rail-mobile">
        <summary>Jump to section</summary>{links}
      </details>
    </nav>
  );
}
