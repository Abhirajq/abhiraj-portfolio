"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Copies the email address. If the Clipboard API is unavailable or refused,
 * it selects the address on the page so the visitor can copy it manually.
 */
export function CopyEmail({ email, targetId }: { email: string; targetId: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const selectAddress = () => {
    const node = document.getElementById(targetId);
    const selection = window.getSelection();
    if (!node || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(email);
      setState("copied");
    } catch {
      selectAddress();
      setState("manual");
    }
    timer.current = setTimeout(() => setState("idle"), 2500);
  };

  return (
    <>
      <button type="button" onClick={copy} className="btn btn-ghost min-h-0 px-3.5 py-1.5 text-[0.6875rem]">
        {state === "copied" ? "Copied" : "Copy"}
        <span className="sr-only"> email address</span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {state === "copied" ? "Email address copied to clipboard." : ""}
        {state === "manual" ? "Couldn't access the clipboard. The address is selected; press Control or Command plus C to copy." : ""}
      </span>
    </>
  );
}
