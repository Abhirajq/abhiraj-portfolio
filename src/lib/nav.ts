/** Navigation data and link helpers. Safe to import from client components (no environment access). */

export const nav = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "experience", label: "Experience" },
  { id: "skills", label: "Skills" },
  { id: "contact", label: "Contact" },
] as const;

/** True for absolute http(s) links that leave the site. */
export function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}
