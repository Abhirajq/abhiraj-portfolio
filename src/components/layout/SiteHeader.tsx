"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { profile } from "@/content/profile";
import { focusSection } from "@/lib/focus";
import { pad2 } from "@/lib/media";
import { nav } from "@/lib/nav";

/** Scroll distance (px) in one direction before the header hides or returns. */
const HIDE_THRESHOLD = 12;
/** Above this offset the header always shows. */
const ALWAYS_SHOW_ABOVE = 480;

/**
 * Fixed header: hides while scrolling down and returns on scroll up (or whenever it receives
 * focus), highlights the section in view (home only), and opens a full-screen menu on small
 * screens. The menu is a native <dialog>, which supplies focus trapping, Escape-to-close and an
 * inert background.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [active, setActive] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  /** Section chosen from the mobile menu; focus goes there instead of back to the Menu button. */
  const menuTargetRef = useRef<string | null>(null);

  // Hide on scroll down, show on scroll up. Direction only changes after HIDE_THRESHOLD px of
  // travel, so the slow tail of an inertial scroll doesn't flicker the header back in.
  useEffect(() => {
    let anchor = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 24);
        if (y <= ALWAYS_SHOW_ABOVE) {
          setHidden(false);
          anchor = y;
        } else if (y - anchor > HIDE_THRESHOLD) {
          setHidden(true);
          anchor = y;
        } else if (anchor - y > HIDE_THRESHOLD) {
          setHidden(false);
          anchor = y;
        }
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll-spy: the nav section crossing the middle band of the viewport, or none (hero, recognition).
  useEffect(() => {
    if (!isHome) return;
    const order: string[] = nav.map((n) => n.id);
    const inBand = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inBand.add(entry.target.id);
          else inBand.delete(entry.target.id);
        }
        setActive(order.find((id) => inBand.has(id)) ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const id of order) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [isHome]);

  // Arriving on the home page with a hash (e.g. from a case study's nav): focus that section.
  useEffect(() => {
    if (!isHome) return;
    const id = window.location.hash.slice(1);
    if (!id) return;
    const frame = requestAnimationFrame(() => focusSection(id));
    return () => cancelAnimationFrame(frame);
  }, [isHome]);

  const openMenu = () => dialogRef.current?.showModal();
  const closeMenu = () => dialogRef.current?.close();

  // After the dialog closes: focus the chosen section, or return focus to the Menu button.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => {
      const target = menuTargetRef.current;
      menuTargetRef.current = null;
      if (target && window.location.pathname === "/") requestAnimationFrame(() => focusSection(target));
      else if (!target) menuButtonRef.current?.focus();
    };
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  // Close the menu on route change.
  useEffect(() => {
    closeMenu();
  }, [pathname]);

  /** In-page nav on the home page: let Next scroll, then move focus to the section. */
  const onNavClick = (id: string) => {
    if (isHome) requestAnimationFrame(() => focusSection(id));
  };

  return (
    <>
      <header
        data-hidden={hidden}
        data-scrolled={scrolled}
        onFocus={() => setHidden(false)}
        className="site-header fixed inset-x-0 top-0 z-50 h-[var(--header-h)]"
      >
        <div className="container-page flex h-full items-center justify-between gap-6">
          {/* Accessible name "AG Abhiraj Govind" contains the visible label at every width (WCAG 2.5.3). */}
          <Link href="/" className="group flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-line-strong font-mono text-[0.75rem] font-medium tracking-wider transition-colors group-hover:border-signal group-hover:text-signal">
              {profile.initials}
            </span>{" "}
            <span className="sr-only text-[0.95rem] font-semibold [font-stretch:85%] sm:not-sr-only">
              {profile.name}
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {nav.map((item) => {
                const current = isHome && active === item.id;
                return (
                  <li key={item.id}>
                    <Link
                      href={`/#${item.id}`}
                      onClick={() => onNavClick(item.id)}
                      aria-current={current ? "location" : undefined}
                      className="label-mono relative block rounded-full px-3.5 py-2 text-mute transition-colors hover:text-paper aria-[current=location]:text-paper"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute left-1/2 top-1 h-1 w-1 -translate-x-1/2 rounded-full bg-signal transition-opacity duration-300 ${current ? "opacity-100" : "opacity-0"}`}
                      />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={profile.resume.href}
              download={profile.resume.fileName}
              className="btn btn-ghost hidden min-h-0 px-4 py-2 sm:inline-flex"
            >
              Résumé<span className="sr-only"> (PDF)</span>
              <span aria-hidden="true">↓</span>
            </a>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={openMenu}
              aria-haspopup="dialog"
              aria-controls="site-menu"
              className="btn btn-ghost min-h-0 px-4 py-2 md:hidden [html:not(.js)_&]:hidden!"
            >
              Menu
            </button>
          </div>
        </div>
        <span aria-hidden="true" className="scroll-progress" />
      </header>

      <dialog
        ref={dialogRef}
        id="site-menu"
        aria-label="Site menu"
        className="site-menu m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0 text-paper"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeMenu();
        }}
      >
        <div className="container-page flex h-full flex-col">
          <div className="flex h-[var(--header-h)] items-center justify-between">
            <span className="label-mono text-faint">Menu</span>
            <button type="button" onClick={closeMenu} className="btn btn-ghost min-h-0 px-4 py-2" autoFocus>
              Close
            </button>
          </div>
          <nav aria-label="Mobile" className="flex flex-1 flex-col justify-center">
            <ol className="space-y-1">
              {nav.map((item, i) => (
                <li key={item.id} className="site-menu-item" style={{ "--i": i } as CSSProperties}>
                  <Link
                    href={`/#${item.id}`}
                    onClick={() => {
                      menuTargetRef.current = item.id;
                      closeMenu();
                    }}
                    className="flex items-baseline gap-4 py-2 text-[clamp(2.5rem,12vw,4.5rem)] font-bold leading-none [font-stretch:70%]"
                  >
                    <span className="label-mono text-signal">{pad2(i + 1)}</span>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <div className="flex flex-wrap gap-3 pb-8">
            <a href={profile.resume.href} download={profile.resume.fileName} className="btn btn-primary">
              Download résumé (PDF) <span aria-hidden="true">↓</span>
            </a>
            <a href={`mailto:${profile.email}`} className="btn btn-ghost">
              Email
            </a>
          </div>
        </div>
      </dialog>
    </>
  );
}
