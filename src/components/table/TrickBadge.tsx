"use client";

import { useEffect, useId, useRef, useState } from "react";
import { TRICKS } from "@/lib/journey/tricks";
import type { TrickSeat } from "@/lib/game/visibleTricks";
import type { SeatPosition } from "./seatLayout";

export function TrickBadge({ seat, name, position }: { seat: TrickSeat; name: string; position: SeatPosition }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const id = useId();
  const pointer = useRef("");
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const tricks = seat.visibleTricks;
  if (!tricks?.length) return null;
  const count = tricks.filter(t => !t.spent).length;
  return (
    <span ref={root} className={`absolute z-20 ${position === "right" ? "top-1 -left-3" : position === "left" ? "top-1 -right-3" : "-top-2 -right-2"}`}
      onPointerEnter={e => { if (e.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={e => { if (e.pointerType === "mouse") setOpen(false); }}>
      <button type="button" aria-label={`${name} · ${count} visible Trick${count === 1 ? "" : "s"} left`}
        aria-expanded={open} aria-describedby={open ? id : undefined}
        onPointerDown={e => { pointer.current = e.pointerType; }}
        onFocus={() => { if (!pointer.current) setOpen(true); }}
        onBlur={() => { pointer.current = ""; setOpen(false); }}
        onClick={() => {
          setOpen(pointer.current === "mouse" || !open);
          pointer.current = "";
        }}
        className="relative flex h-6 min-w-8 cursor-pointer items-center justify-center gap-0.5 rounded-full border-2 border-ft-ink bg-sky-200 px-1 font-ft-body text-sm leading-none font-black text-ft-ink shadow-[0_2px_0_#1a1340] before:absolute before:-inset-1 focus-visible:outline-2 focus-visible:outline-white">
        <span aria-hidden="true">✦</span>{count}
      </button>
      {open && (
        <span id={id} role="tooltip" data-trick-list="" className={`absolute z-50 w-max rounded-xl border-2 border-ft-ink bg-ft-cream px-3 py-2 text-left font-ft-body text-sm leading-tight font-bold text-ft-ink shadow-[0_3px_0_#1a1340] ${position === "bottom" ? "bottom-full" : "top-full"} ${position === "right" ? "right-0" : "left-0"}`}>
          {tricks.map(({ kind, spent }) => (
            <span key={kind} className="block whitespace-nowrap py-0.5">
              <span className={spent ? "line-through" : ""}>{TRICKS[kind][0]}</span>{spent && " · Used"}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** Compare committed views so retries, duplicate broadcasts and Lucky Draw's
 * follow-up choice do not announce the same play twice. */
export function TrickFlash({ seats, me, nameOf, opening }: {
  seats: TrickSeat[]; me: number | null; nameOf: (seat: number) => string; opening: boolean;
}) {
  const plays = seats.flatMap((s, seat) => (s.visibleTricks ?? []).filter(t => t.spent)
    .map(t => ({ seat, kind: t.kind, key: seat + "/" + t.kind })));
  const [seen, setSeen] = useState(() => new Set(opening ? [] : plays.map(p => p.key)));
  const [flash, setFlash] = useState<typeof plays>([]);
  const fresh = plays.filter(p => !seen.has(p.key));
  if (fresh.length) {
    setSeen(new Set(plays.map(p => p.key)));
    setFlash(fresh);
  }
  useEffect(() => {
    if (!flash.length) return;
    const timer = setTimeout(() => setFlash([]), 1500);
    return () => clearTimeout(timer);
  }, [flash]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[25%] z-[48] flex flex-col items-center gap-1">
      {flash.map(({ seat, kind, key }) => (
        <span key={key} className="ft-moment flex max-w-[88%] -rotate-3 items-center gap-2 rounded-xl border-[3px] border-ft-ink bg-sky-200 px-3 py-1.5 font-ft-display text-lg text-ft-ink shadow-[0_4px_0_#1a1340]">
          <span aria-hidden="true">✦</span>
          <span className="truncate font-ft-body text-base font-bold">{seat === me ? "You" : nameOf(seat)} played</span>
          <span className="shrink-0">{TRICKS[kind][0]}!</span>
        </span>
      ))}
    </div>
  );
}
