"use client";

import { useEffect, useId, useRef, useState } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Bottom sheet opened only by the player (chat, rules, menu). It may cover the table.
 * Panel tone, ink outline, rounded top, grab handle, close button; closes on Escape, a tap
 * on the backdrop and the close button. Focus moves into the panel when it opens (and again
 * when its content kind changes) and returns to whatever had focus before it opened.
 */
export function Sheet({
  title,
  contentKey,
  onClose,
  cue,
  desktop = false,
  landscape = false,
  children,
}: {
  title: string;
  /** Changes when the sheet switches content (menu → rules) so focus moves to the new panel. */
  contentKey: string;
  onClose: () => void;
  /** Slim strip at the top of the panel (the turn cue); never takes focus by itself. */
  cue?: React.ReactNode;
  /** Desktop layout: a centred card of limited width instead of a full-width bottom sheet. */
  desktop?: boolean;
  /** Landscape phone: the same centred card, nearly as tall as the window (a bottom sheet would leave no room for content). */
  landscape?: boolean;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Remember the opener on the first render, before the commit makes the stage behind the
  // sheet inert (an inert element loses focus, so reading it in an effect would be too late).
  // The sheet only mounts after a tap, never on the server.
  const [opener] = useState(() =>
    typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );

  // Escape closes; the opener gets focus back when the sheet goes away (by then the stage
  // is no longer inert: the attribute is removed in the same commit, before this cleanup).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      // Tab wraps inside the panel, so focus never leaves for the page end or browser UI
      // (the stage behind is inert, so nothing else in the page could take it anyway).
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel || !panel.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [opener]);

  useEffect(() => {
    panelRef.current?.focus();
  }, [contentKey]);

  const card = desktop || landscape;
  return (
    <div className={`fixed inset-0 z-50 flex flex-col ${card ? "items-center justify-center px-4" : "justify-end"}`}>
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-ft-shadow/60" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative flex ${landscape ? "max-h-[94dvh] pb-2" : "max-h-[70dvh] pb-[calc(12px+env(safe-area-inset-bottom))]"} flex-col border-[3px] border-ft-ink bg-ft-panel outline-none ${
          card
            ? `w-full ${landscape ? "max-w-[520px]" : "max-w-[460px]"} rounded-[28px] shadow-[0_6px_0_#0d0624]`
            : "rounded-t-[28px] border-b-0 shadow-[0_-4px_0_#0d0624]"
        }`}
      >
        <span aria-hidden className={`mx-auto mt-2 h-1.5 w-11 flex-none rounded-full bg-white/30 ${card ? "hidden" : ""}`} />
        {cue}
        <div className="flex flex-none items-center gap-2 pb-2 pl-5 pr-3 pt-1">
          <h2 id={titleId} className="mr-auto font-ft-display text-[21px] font-normal leading-tight">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ft-press ft-press-sm relative grid size-11 flex-none cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream"
          >
            <svg aria-hidden viewBox="0 0 24 24" width="18" height="18">
              <path d="M6 6l12 12M18 6L6 18" stroke="#1a1340" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
