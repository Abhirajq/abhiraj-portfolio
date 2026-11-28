import { notFound } from "next/navigation";
import { featuredProjects } from "@/content";
import { ogContentType, ogSize, socialCard } from "@/lib/og";

export const size = ogSize;
export const contentType = ogContentType;
export const alt = "Case study: project name and category";

export function generateStaticParams() {
  return featuredProjects.map((p) => ({ slug: p.slug }));
}

export default async function CaseStudyImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // The proxy already rejects unknown slugs; this keeps the route safe on its own too.
  const project = featuredProjects.find((p) => p.slug === slug);
  if (!project) notFound();
  return socialCard({
    label: "§ Case study",
    title: <span>{project.title}</span>,
    titleSize: project.title.length > 10 ? 120 : 150,
    footer: `${project.organization} · ${project.category}`,
  });
}
