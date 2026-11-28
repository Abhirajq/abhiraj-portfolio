import { profile, recognition, roles, type Project } from "@/content";
import { siteUrl } from "./site";

/** schema.org Person + WebSite graph, built only from static content. */
export function buildStructuredData() {
  const current = roles.find((r) => r.end === null);
  const education = recognition.find((r) => r.kind === "education");
  const publication = recognition.find((r) => r.kind === "publication");

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        name: profile.name,
        url: siteUrl,
        description: profile.summary,
        image: `${siteUrl}/opengraph-image`,
        email: `mailto:${profile.email}`,
        jobTitle: current?.title ?? profile.role,
        // Only a role without an end date names an employer.
        ...(current ? { worksFor: { "@type": "Organization", name: current.organization } } : {}),
        alumniOf: education
          ? { "@type": "CollegeOrUniversity", name: education.context }
          : undefined,
        knowsAbout: [
          "AI agent evaluation",
          "Reinforcement learning environments",
          "LLM post-training",
          "Docker",
          "Python",
          "Machine learning",
        ],
        sameAs: [profile.links.github.href, profile.links.linkedin.href],
        subjectOf: publication
          ? {
              "@type": "ScholarlyArticle",
              name: publication.title,
              datePublished: publication.date,
              publisher: { "@type": "Organization", name: publication.context },
            }
          : undefined,
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: `${profile.name}, ${profile.role}`,
        publisher: { "@id": `${siteUrl}/#person` },
        inLanguage: "en",
      },
    ],
  };
}

/** schema.org CreativeWork + BreadcrumbList for one case study, built only from static content. */
export function buildCaseStudyStructuredData(project: Project) {
  const url = `${siteUrl}/work/${project.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CreativeWork",
        "@id": `${url}#case-study`,
        name: project.title,
        headline: `${project.title}: ${project.category}`,
        description: project.tagline,
        url,
        image: `${url}/opengraph-image`,
        author: { "@id": `${siteUrl}/#person` },
        isPartOf: { "@id": `${siteUrl}/#website` },
        keywords: project.stack.join(", "),
        ...(project.organization !== "Personal project"
          ? { sourceOrganization: { "@type": "Organization", name: project.organization } }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Work", item: `${siteUrl}/#work` },
          { "@type": "ListItem", position: 3, name: project.title, item: url },
        ],
      },
    ],
  };
}

/** Serialize for a <script type="application/ld+json"> tag, escaping "<" so content can't close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
