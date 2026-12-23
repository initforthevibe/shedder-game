"use client";

import { playMenuClick } from "@/lib/game/sound";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { FeltSwitch } from "@/components/ui/FeltSwitch";
import { SORT_OPTIONS, handToolsActive, handToolsLabel, type SortMode } from "./handSort";

/**
 * The Hand key: a 44px cream circle at the left end of the action bar (the emote key's twin on
 * the right), shown while the hand tools apply (2+ cards). It opens an upward felt panel with
 * the hand's Order (a three-way segmented control) and "Group same ranks" (a switch); every
 * control is at least 44px tall. A gold dot on the key says the hand is sorted or grouped.
 * The panel stays open while you change things; an outside tap, Escape or focus leaving it
 * closes it, and focus goes back to the key (like the emote panel). It is a labelled group,
 * "Hand tools", which the stage's Escape handler treats like an open emote panel.
 */
export function HandToolsButton({
  sortMode,
  onSetSort,
  grouped,
  onSetGrouped,
  defaultOpen = false,
}: {
  sortMode: SortMode;
  onSetSort: (mode: SortMode) => void;
  grouped: boolean;
  onSetGrouped: (on: boolean) => void;
  /** Start with the panel open (the style guide). */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);
  const orderLabelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const outside = (e: Event) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  // Opened by the player: focus the current Order choice.
  useLayoutEffect(() => {
    if (!open || !focusFirst.current) return;
    focusFirst.current = false;
    panelRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
  }, [open]);

  const active = handToolsActive(sortMode, grouped);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-label={handToolsLabel(sortMode, grouped)}
        onClick={() => {
          focusFirst.current = !open;
          if (!open) playMenuClick(); // the menu click, on opening only
          setOpen((o) => !o);
        }}
        className="ft-press ft-press-sm relative grid size-11 cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream text-ft-ink"
      >
        {/* Three fanned cards. */}
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round">
          <rect x="3" y="6" width="9" height="13" rx="1.6" transform="rotate(-14 7.5 12.5)" />
          <rect x="8" y="5" width="9" height="13" rx="1.6" fill="#fffaf0" />
          <rect x="12.5" y="6" width="9" height="13" rx="1.6" transform="rotate(14 17 12.5)" fill="#fffaf0" />
        </svg>
        {active && (
          <span aria-hidden className="absolute -right-[3px] -top-[3px] size-[13px] rounded-full border-[2.5px] border-ft-ink bg-ft-gold" />
        )}
      </button>
      {open && (
        <div
          ref={panelRef}
          role="group"
          aria-label="Hand tools"
          className="absolute bottom-full left-0 z-50 mb-2 flex w-[min(300px,calc(100vw-1.5rem))] flex-col gap-3 rounded-2xl border-[3px] border-ft-ink bg-ft-panel p-3 shadow-[3px_4px_0_#1a1340]"
        >
          <div>
            <p id={orderLabelId} className="mb-1.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-ft-text/75">
              Order
            </p>
            <div
              role="group"
              aria-labelledby={orderLabelId}
              className="ft-slab ft-press-sm mb-[3px] flex rounded-full border-[3px] border-ft-ink bg-ft-cream"
            >
              {SORT_OPTIONS.map((o, i) => {
                const on = sortMode === o.mode;
                return (
                  <button
                    key={o.mode}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onSetSort(o.mode)}
                    className={`ft-press-seg relative min-h-[44px] flex-1 cursor-pointer whitespace-nowrap px-1 font-ft-display text-[14px] text-ft-ink outline-none focus-visible:z-[1] focus-visible:shadow-[inset_0_0_0_3px_#1a1340]! ${
                      i === 0 ? "rounded-l-full" : i === SORT_OPTIONS.length - 1 ? "rounded-r-full border-l-2 border-ft-ink" : "border-l-2 border-ft-ink"
                    } ${on ? "bg-ft-gold" : "bg-ft-cream"}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
          <FeltSwitch label="Group same ranks" on={grouped} onToggle={() => onSetGrouped(!grouped)} />
        </div>
      )}
    </div>
  );
}
