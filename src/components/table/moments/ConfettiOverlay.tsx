"use client";

import { useEffect, useRef } from "react";
import { Stamp } from "@/components/ui/Stamp";
import { CONFETTI_MS, CONFETTI_PIECES } from "./confetti";

/**
 * The winner's confetti. Plays once when mounted and calls `onDone` after about 1.5 seconds
 * (the parent then unmounts it). Fixed over the whole screen, takes no taps and shifts no
 * layout. Under reduced motion the pieces are hidden and a still sticker (`label`, "Winner!" by default, none for null) shows for
 * the same time. Decorative: the announcement is made elsewhere (MomentsAnnouncer).
 */
export function Confetti({ onDone, label = "Winner!" }: { onDone?: () => void; label?: string | null }) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const id = setTimeout(() => doneRef.current?.(), CONFETTI_MS);
    return () => clearTimeout(id);
  }, []);

  return (
    <div aria-hidden data-testid="confetti" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      <div className="motion-reduce:hidden">
        {CONFETTI_PIECES.map((p, i) => (
          <span
            key={i}
            className={`ft-confetti-piece absolute top-0 border border-ft-ink ${p.shape === "dot" ? "h-2.5 w-2.5 rounded-full" : "h-3.5 w-2 rounded-[2px]"}`}
            style={{
              left: `${p.left}%`,
              backgroundColor: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              ["--ft-spin" as string]: `${p.rotate}deg`,
            }}
          />
        ))}
      </div>
      {label && (
        <div className="hidden items-start justify-center pt-[22vh] motion-reduce:flex">
          <Stamp tone="gold" className="text-[28px]! px-5! py-3!">
            {label}
          </Stamp>
        </div>
      )}
    </div>
  );
}
