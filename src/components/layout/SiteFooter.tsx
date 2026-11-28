import { cacheLife } from "next/cache";
import { profile, sectionCopy } from "@/content";
import { nav } from "@/lib/nav";
import { SectionLink } from "@/components/ui/SectionLink";
import { SmartLink } from "@/components/ui/SmartLink";

async function getYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const year = await getYear();
  const links = [
    { label: "Email", href: `mailto:${profile.email}` },
    { label: profile.links.linkedin.label, href: profile.links.linkedin.href },
    { label: profile.links.github.label, href: profile.links.github.href },
    { label: "Résumé (PDF)", href: profile.resume.href },
  ];

  return (
    <footer className="relative overflow-hidden border-t border-line pt-16 pb-8">
      <div className="container-page">
        <div className="grid-page gap-y-10">
          <p className="col-span-12 max-w-[28ch] text-h3 text-paper md:col-span-6">
            {sectionCopy.footer.statement}
          </p>
          {/* Section index doubles as the navigation when JavaScript (and so the mobile menu) is unavailable. */}
          <nav
            aria-label="Footer"
            className="col-span-12 grid grid-cols-2 gap-x-6 gap-y-8 md:col-span-6 md:justify-self-end md:gap-x-16"
          >
            <div>
              <p className="label-mono mb-4 text-faint">Index</p>
              <ul className="grid gap-y-3">
                {nav.map((item) => (
                  <li key={item.id}>
                    <SectionLink section={item.id} className="link-underline label-mono text-mute hover:text-paper">
                      {item.label}
                    </SectionLink>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label-mono mb-4 text-faint">Elsewhere</p>
              <ul className="grid gap-y-3">
                {links.map((l) => (
                  <li key={l.label}>
                    <SmartLink href={l.href} className="link-underline label-mono text-mute hover:text-paper">
                      {l.label}
                    </SmartLink>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        {/* Decorative logotype. The text comes from CSS generated content (sections.css), so the
            element has no text node for contrast checkers to flag; it's aria-hidden either way. */}
        <div className="footer-wordmark-box mt-20">
          <p
            aria-hidden="true"
            data-wordmark={profile.name}
            className="footer-wordmark select-none whitespace-nowrap font-extrabold uppercase leading-[0.8] text-ink-3"
          />
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="data-mono text-faint">
            © {year} {profile.name}
          </p>
          <p className="data-mono text-faint">{sectionCopy.footer.colophon}</p>
          <a href="#top" className="label-mono link-underline text-mute hover:text-paper">
            Back to top <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
