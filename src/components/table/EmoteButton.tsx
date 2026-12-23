"use client";

import { playMenuClick } from "@/lib/game/sound";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { EmoteKey } from "@/lib/chat/emotes";
import { EmoteGrid } from "./EmoteGrid";

/**
 * The felt-table emote button: a 44px cream circle with a smile, and an upward felt panel of
 * emote thumbnails. Picking closes the panel; an outside
 * tap and Escape close it too, and focus goes back to the button. The panel lines up with the
 * button's right edge by default (the button sits at the right end of the action bar) and is
 * at most as wide as the screen minus its gutters. Its height is capped to the room above the
 * button, so it never pokes out of the top of the screen; a long list scrolls inside it. The
 * panel is a labelled group of plain buttons (no menu roles: there is no arrow-key support);
 * opening it moves focus to the first emote, and it also closes when focus leaves it (a sheet
 * opening makes the table inert).
 */
export function EmoteButton({
  onPick,
  align = "right",
  defaultOpen = false,
}: {
  onPick: (key: EmoteKey) => void;
  /** Which edge of the button the panel lines up with, so it stays on screen. */
  align?: "left" | "right";
  /** Start with the panel open (the style guide). */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onFocusIn = (e: FocusEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  // Cap the panel to the room above the button (8px gutter at the top and 8px above the
  // button), then, if the panel was opened by the user, move focus to the first emote.
  useLayoutEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    if (!panel || !trigger) return;
    panel.style.maxHeight = `${Math.max(96, Math.floor(trigger.getBoundingClientRect().top - 16))}px`;
    if (focusFirst.current) {
      focusFirst.current = false;
      panel.querySelector<HTMLButtonElement>("button")?.focus();
    }
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-label="React"
        onClick={() => {
          focusFirst.current = !open;
          if (!open) playMenuClick(); // the menu click, on opening only
          setOpen((o) => !o);
        }}
        className="ft-press ft-press-sm relative grid size-11 cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream text-ft-ink"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M8 14c1 1.7 2.4 2.5 4 2.5s3-.8 4-2.5" />
          <circle cx="9" cy="9.5" r="0.6" fill="currentColor" />
          <circle cx="15" cy="9.5" r="0.6" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <div
          ref={panelRef}
          className={`absolute bottom-full z-50 mb-2 max-h-[60dvh] w-max max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border-[3px] border-ft-ink bg-ft-panel p-2 shadow-[3px_4px_0_#1a1340] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <EmoteGrid
            fixedTiles
            onPick={(key) => {
              onPick(key);
              setOpen(false);
              triggerRef.current?.focus();
            }}
          />
        </div>
      )}
    </div>
  );
}
