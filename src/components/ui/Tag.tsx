import type { ReactNode } from "react";

export function Tag({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "signal" }) {
  const toneClass =
    tone === "signal" ? "border-signal/50 text-signal" : "border-line-strong text-mute";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[0.75rem] leading-none ${toneClass}`}
    >
      {children}
    </span>
  );
}
