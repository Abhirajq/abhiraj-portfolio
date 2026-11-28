import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { profile } from "@/content";

/** Shared renderer for the site's social cards (home and case studies). Server-only: reads font files. */

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

/* Static font subsets (OFL), read once at module scope. See assets/fonts/README.md. */
const fontDir = join(process.cwd(), "assets", "fonts");
const [condensed, regular, mono] = await Promise.all([
  readFile(join(fontDir, "Archivo-Condensed-ExtraBold.ttf")),
  readFile(join(fontDir, "Archivo-Regular.ttf")),
  readFile(join(fontDir, "JetBrainsMono-Medium.ttf")),
]);

export const OG = {
  ink: "#0c0c0b",
  paper: "#edece6",
  mute: "#a09f97",
  line: "#3d3d37",
  signal: "#ffae2b",
} as const;

/** A small trajectory motif: dead-end runs in grey, one passing run in amber. */
function Trajectories() {
  const fails = [
    "M20 230 H80 V170 H140 V130",
    "M20 230 H60 V290 H120 V330 H160",
    "M20 230 H100 V250 H150 V200 H190",
    "M20 230 H40 V150 H90 V90",
  ];
  const pass = "M20 230 H120 V190 H200 V230 H280 V170 H330";
  return (
    <svg width="360" height="400" viewBox="0 0 360 400" fill="none">
      {Array.from({ length: 9 }).flatMap((_, r) =>
        Array.from({ length: 9 }).map((__, c) => (
          <circle key={`${r}-${c}`} cx={20 + c * 40} cy={30 + r * 40} r="1.6" fill={OG.line} />
        )),
      )}
      {fails.map((d) => (
        <path key={d} d={d} stroke={OG.line} strokeWidth="3" />
      ))}
      <path d={pass} stroke={OG.signal} strokeWidth="4" />
      <circle cx="20" cy="230" r="7" fill={OG.paper} />
      <circle cx="330" cy="170" r="12" stroke={OG.signal} strokeWidth="3" />
      <circle cx="330" cy="170" r="5" fill={OG.signal} />
    </svg>
  );
}

interface CardOptions {
  /** Top-right mono label, e.g. "§ Portfolio" or "§ Case study". */
  label: string;
  /** Large condensed title block. */
  title: ReactNode;
  /** Title size in px (long titles need less). */
  titleSize?: number;
  /** Footer line beside the amber rule. */
  footer: string;
}

export function socialCard({ label, title, titleSize = 150, footer }: CardOptions) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: OG.ink,
          color: OG.paper,
          padding: "60px 72px",
          fontFamily: "Archivo",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "JetBrains Mono",
            fontSize: 22,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: OG.mute,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 999,
                border: `2px solid ${OG.line}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                color: OG.paper,
              }}
            >
              {profile.initials}
            </div>
            <span>{profile.name}</span>
          </div>
          <span style={{ color: OG.signal }}>{label}</span>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontFamily: "Archivo Condensed",
              fontSize: titleSize,
              lineHeight: 0.9,
              letterSpacing: "-0.03em",
              maxWidth: 760,
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", marginBottom: -40, marginRight: -24 }}>
            <Trajectories />
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 96, height: 6, background: OG.signal, flexShrink: 0 }} />
          <span style={{ fontSize: 28, color: OG.mute }}>{footer}</span>
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: [
        { name: "Archivo Condensed", data: condensed, weight: 800, style: "normal" },
        { name: "Archivo", data: regular, weight: 400, style: "normal" },
        { name: "JetBrains Mono", data: mono, weight: 500, style: "normal" },
      ],
    },
  );
}
