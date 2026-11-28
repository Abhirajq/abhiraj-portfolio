import type { Metadata } from "next";
import { profile } from "@/content";

/** Site-wide title and Open Graph defaults, shared by the root layout and pages that extend them. */
export const siteTitle = `${profile.name}: ${profile.role}, AI agents & evaluation`;

const [firstName, ...rest] = profile.name.split(" ");

/**
 * A page that sets `openGraph` replaces the inherited object entirely, so pages extend this
 * instead of starting from scratch.
 */
export const siteOpenGraph = {
  type: "profile",
  siteName: profile.name,
  title: siteTitle,
  description: profile.summary,
  locale: "en_US",
  firstName,
  lastName: rest.join(" "),
} satisfies Metadata["openGraph"];
