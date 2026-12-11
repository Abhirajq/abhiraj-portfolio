import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { RevealObserver } from "@/components/ui/RevealObserver";

export const metadata: Metadata = {
  title: "Not found",
  description: "This page doesn't exist.",
  // No robots entry: Next.js already injects noindex on not-found responses.
};

const readout = [
  { step: "resolve route", result: "FAIL" },
  { step: "check redirects", result: "FAIL" },
  { step: "exit", result: "404" },
];

export default function NotFound() {
  return (
    <section
      aria-labelledby="notfound-heading"
      className="container-page flex min-h-[85dvh] flex-col justify-center pt-[calc(var(--header-h)+4rem)] pb-24"
    >
      <p className="label-mono flex items-center gap-3 text-faint">
        <span className="text-signal">§404</span>
        <span aria-hidden="true" className="h-px w-8 bg-line-strong" />
        <span>Not found</span>
      </p>

      <h1 id="notfound-heading" className="text-display mt-8">
        <span className="line enter-rise" style={{ "--i": 0 } as CSSProperties}>
          <span>Task not</span>
        </span>
        <span className="line enter-rise" style={{ "--i": 1 } as CSSProperties}>
          <span>
            found<span className="text-signal">.</span>
          </span>
        </span>
      </h1>

      <div className="mt-12 grid gap-10 md:grid-cols-[minmax(0,32rem)_1fr] md:items-end">
        <p className="text-lead text-mute enter-fade">
          This page doesn&rsquo;t exist, or it moved. Nothing on the site is hidden behind it.
        </p>
        <ol aria-label="Verifier log" className="notfound-readout data-mono space-y-1.5 pl-5 text-faint enter-fade" style={{ "--i": 1 } as CSSProperties}>
          {readout.map((r) => (
            <li key={r.step} className="flex max-w-80 items-baseline gap-2">
              <span aria-hidden="true">&gt;</span>
              <span>{r.step}</span>
              <span aria-hidden="true" className="flex-1 border-b border-dotted border-line-strong" />
              <span className={r.result === "FAIL" ? "text-fail" : "text-paper"}>{r.result}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-14 flex flex-wrap gap-3 enter-fade" style={{ "--i": 2 } as CSSProperties}>
        <Link href="/" className="btn btn-primary">
          Back to the start <span aria-hidden="true">→</span>
        </Link>
        <Link href="/#work" className="btn btn-ghost">
          See the work
        </Link>
      </div>
      <RevealObserver />
    </section>
  );
}
