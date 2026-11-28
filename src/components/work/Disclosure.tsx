"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";

const subscribeNever = () => () => {};

interface Props {
  /** Base id for the button and panel. */
  id: string;
  title: string;
  meta: ReactNode;
  status: string;
  children: ReactNode;
}

/**
 * One accordion item. Without JS the panel is open, reachable and not inert. With JS, CSS collapses
 * it from first paint (html.js) and hides its contents with visibility:hidden, which also takes them
 * out of the tab order and accessibility tree; once hydrated, collapsed panels are also `inert`.
 */
export function Disclosure({ id, title, meta, status, children }: Props) {
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [open, setOpen] = useState(false);
  const expanded = hydrated ? open : true;
  const buttonId = `${id}-button`;
  const panelId = `${id}-panel`;

  return (
    <div className="earlier-item" data-open={hydrated && open ? "true" : "false"}>
      <h4 className="earlier-heading">
        <button
          id={buttonId}
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          className="earlier-button"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="earlier-title">{title}</span>
          <span className="earlier-meta">{meta}</span>
          <span className="earlier-status">{status}</span>
          <span aria-hidden="true" className="earlier-toggle" />
        </button>
      </h4>
      <div id={panelId} role="region" aria-labelledby={buttonId} className="earlier-panel" inert={!expanded}>
        <div className="earlier-panel-inner">
          <div className="earlier-body">{children}</div>
        </div>
      </div>
    </div>
  );
}
