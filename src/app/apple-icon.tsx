import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { profile } from "@/content";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const mono = await readFile(join(process.cwd(), "assets", "fonts", "JetBrainsMono-Medium.ttf"));

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0c0c0b",
        }}
      >
        <div
          style={{
            width: 132,
            height: 132,
            borderRadius: 999,
            border: "4px solid #ffae2b",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "JetBrains Mono",
            fontSize: 52,
            letterSpacing: "0.04em",
            color: "#ffae2b",
          }}
        >
          {profile.initials}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "JetBrains Mono", data: mono, weight: 500, style: "normal" }] },
  );
}
