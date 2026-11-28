const NATIVELY_FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]";

/**
 * Move keyboard focus to an in-page section after hash navigation, so the next Tab continues
 * from there instead of jumping back to the link that was activated (WCAG 2.4.3).
 * Prefers the section's heading (via aria-labelledby), which screen readers announce.
 * Scrolling is left to the caller or the browser (preventScroll).
 */
export function focusSection(id: string): boolean {
  const section = document.getElementById(id);
  if (!section) return false;
  const headingId = section.getAttribute("aria-labelledby")?.split(/\s+/)[0];
  const target = (headingId && document.getElementById(headingId)) || section;
  if (!target.matches(NATIVELY_FOCUSABLE)) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  return true;
}
