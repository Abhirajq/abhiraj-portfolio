import { profile } from "@/content";
import { OG, ogContentType, ogSize, socialCard } from "@/lib/og";

export const alt = `${profile.name}, ${profile.role}. ${profile.headline}`;
export const size = ogSize;
export const contentType = ogContentType;

export default function OpengraphImage() {
  return socialCard({
    label: "§ Portfolio",
    title: (
      <>
        <span>Solved means</span>
        <span style={{ display: "flex" }}>
          <span style={{ color: OG.signal }}>verified</span>
          <span>.</span>
        </span>
      </>
    ),
    footer: profile.availability
      ? `${profile.role} · Open to work · AI agents & evaluation`
      : `${profile.role} · AI agents, evaluation & training data`,
  });
}
