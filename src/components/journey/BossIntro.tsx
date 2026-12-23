"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import type { BossIntro as Intro } from "@/lib/journey/bossIntros";
import { readSound } from "@/lib/game/soundPref";

/**
 * The boss intro before a boss fight (DEV-762): a full-screen layer with the boss in portrait, a red "BOSS" sticker,
 * the boss's name and their line, drawn by the game (nothing is baked into the picture). With a clip it plays the
 * clip (muted when the game's sound is off) and holds the last frame; without one, or when the browser refuses to
 * play, or under reduced motion, it shows the first frame (a slow push-in, static under reduced motion).
 *
 * "Fight!" (or Escape) ends it at any moment; `onDone` is called once, `finished` once the clip ended or the still
 * has been up for 3 s, else `skipped`. `contained` draws it inside its parent (the style guide).
 */
const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(onChange: () => void): () => void {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const readReduced = () => window.matchMedia(REDUCED).matches;

const STILL_WATCHED_MS = 3000;

export function BossIntro({ intro, onDone, contained = false, muted }: { intro: Intro; onDone: (outcome: "finished" | "skipped") => void; contained?: boolean; muted?: boolean }) {
  const reduce = useSyncExternalStore(subscribeReduced, readReduced, () => false);
  const [clipFailed, setClipFailed] = useState(false);
  const [watched, setWatched] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fightRef = useRef<HTMLButtonElement>(null);
  const done = useRef(false);
  const playClip = intro.clip !== undefined && !clipFailed && !reduce;

  const finish = () => {
    if (done.current) return;
    done.current = true;
    videoRef.current?.pause();
    onDone(watched ? "finished" : "skipped");
  };

  useEffect(() => {
    fightRef.current?.focus({ preventScroll: true });
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => before?.focus?.();
  }, []);

  // A still counts as watched after a few seconds; a clip once it ended.
  useEffect(() => {
    if (playClip) return;
    const t = setTimeout(() => setWatched(true), STILL_WATCHED_MS);
    return () => clearTimeout(t);
  }, [playClip]);

  useEffect(() => {
    if (!playClip) return;
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted ?? !readSound();
    const p = v.play();
    if (p && typeof p.then === "function") p.catch(() => setClipFailed(true));
  }, [playClip, muted]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      finish();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Boss: ${intro.boss}`}
      onKeyDown={onKeyDown}
      data-boss-intro={intro.level}
      className={`${contained ? "absolute" : "fixed"} inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-ft-shadow px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] text-ft-text`}
    >
      <div className="relative aspect-[9/16] h-[min(calc(100svh-140px),760px)] max-w-full overflow-hidden rounded-[22px] border-4 border-ft-ink bg-black shadow-[0_6px_0_#0d0624]">
        {playClip ? (
          <video
            ref={videoRef}
            src={intro.clip}
            poster={intro.still}
            playsInline
            preload="auto"
            disablePictureInPicture
            controls={false}
            onEnded={() => setWatched(true)}
            onError={() => setClipFailed(true)}
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a full-bleed still inside a fixed frame
          <img src={intro.still} alt="" aria-hidden className="ft-intro-push absolute inset-0 h-full w-full origin-[50%_35%] object-cover" />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 to-transparent" />
        <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
          <span className="ft-intro-slam inline-block -rotate-[8deg] rounded-lg border-[3px] border-ft-ink bg-ft-red px-3.5 py-1.5 font-ft-display text-[22px] leading-none text-white shadow-[3px_3px_0_#1a1340]">
            BOSS
          </span>
          <h2 className="ft-intro-slam m-0 pl-1 font-ft-display text-[30px] font-normal leading-none text-ft-gold [text-shadow:0_3px_0_#1a1340]">{intro.boss}</h2>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/55 to-transparent" />
        <p className="ft-intro-rise absolute inset-x-3 bottom-3 m-0 rounded-2xl border-[3px] border-ft-ink bg-ft-cream px-3.5 py-2.5 text-[15px] font-bold leading-snug text-ft-ink shadow-[0_4px_0_#1a1340]">
          &ldquo;{intro.line}&rdquo;
        </p>
      </div>
      <button
        ref={fightRef}
        type="button"
        onClick={finish}
        className="ft-press ft-press-md relative min-h-[48px] cursor-pointer rounded-full border-[3px] border-ft-ink bg-ft-gold px-8 font-ft-display text-[20px] text-ft-ink focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ft-gold"
      >
        Fight!
      </button>
    </div>
  );
}
