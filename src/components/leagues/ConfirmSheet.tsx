"use client";

import { useEffect, useId, useRef, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import type { ConfirmCopy } from "@/lib/leagues/privacy";
import { ErrorBox } from "./parts";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A felt confirmation sheet for a change that exposes or hides something (a league going Public, leaving
 * Public, letting outsiders watch). A modal dialog: bottom sheet on a phone, centred card from 640px, and
 * scrollable inside, so it also fits a landscape phone. Escape and the second key cancel; focus lands
 * on the cancel key (the safe one) and returns to the opener. The confirm key keeps its colour: gold.
 */
export function ConfirmSheet({
  copy,
  busy,
  error,
  onConfirm,
  onCancel,
  autoFocus = true,
  inline = false,
}: {
  copy: ConfirmCopy;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  autoFocus?: boolean;
  /** Draw the card in the page flow instead of over it (the style guide shows many sheets at once). */
  inline?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef(onCancel);
  useEffect(() => {
    cancelRef.current = onCancel;
  }, [onCancel]);
  const [opener] = useState(() =>
    typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );

  useEffect(() => {
    if (inline) return;
    if (autoFocus) panelRef.current?.querySelector<HTMLElement>("[data-cancel-wrap] button")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cancelRef.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const nodes = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [autoFocus, inline, opener]);

  return (
    <div className={inline ? "mt-6 flex justify-center bg-ft-shadow/85 p-4" : "fixed inset-0 z-50 flex items-end justify-center bg-ft-shadow/85 sm:items-center sm:p-4"}>
      {!inline && (
        <button type="button" aria-label="Close" tabIndex={-1} onClick={onCancel} className="absolute inset-0 cursor-default" />
      )}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal={inline ? undefined : "true"}
        aria-labelledby={titleId}
        className="relative flex max-h-full w-full max-w-[30rem] flex-col gap-4 overflow-y-auto overscroll-contain rounded-t-[28px] border-[3px] border-ft-ink bg-ft-cream p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ft-ink shadow-[0_6px_0_#0d0624] sm:rounded-[28px] sm:p-6"
      >
        <h2 id={titleId} className="font-ft-display text-[28px] font-normal leading-tight">
          {copy.title}
        </h2>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {copy.lines.map((line) => (
            <li key={line} className="flex items-start gap-3 font-ft-body text-[16px] font-medium leading-snug">
              <span aria-hidden="true" className="mt-[7px] h-3 w-3 flex-none rounded-full border-2 border-ft-ink bg-ft-gold" />
              {line}
            </li>
          ))}
        </ul>
        {error && <ErrorBox>{error}</ErrorBox>}
        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <PillButton onClick={onConfirm} disabled={busy} aria-busy={busy} className="min-h-[44px] w-full sm:flex-1">
            {busy ? "Saving..." : copy.confirm}
          </PillButton>
          <span data-cancel-wrap className="contents">
            <PillButton variant="secondary" onClick={onCancel} disabled={busy} className="min-h-[44px] w-full sm:flex-1">
              {copy.cancel}
            </PillButton>
          </span>
        </div>
      </div>
    </div>
  );
}
