import type { Metadata } from "next";
import { siteOpenGraph } from "@/lib/metadata";
import { Hero } from "@/components/sections/Hero";
import { About } from "@/components/sections/About";
import { Work } from "@/components/sections/Work";
import { Experience } from "@/components/sections/Experience";
import { Skills } from "@/components/sections/Skills";
import { Recognition } from "@/components/sections/Recognition";
import { Contact } from "@/components/sections/Contact";
import { MeasureTape } from "@/components/objects/MeasureTape";
import { RevealObserver } from "@/components/ui/RevealObserver";

// Canonical and og:url live here, not in the root layout, so routes without their own metadata
// don't declare the home page as canonical. openGraph extends the shared defaults, because a
// page-level openGraph object replaces the inherited one.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { ...siteOpenGraph, url: "/" },
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <About />
      <MeasureTape />
      <Work />
      <Experience />
      <Skills />
      <Recognition />
      <Contact />
      <RevealObserver />
    </>
  );
}
