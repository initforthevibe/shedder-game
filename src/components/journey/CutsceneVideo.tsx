"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import type { BeatVideo } from "@/lib/journey/beats";

/**
 * A story clip between levels (DEV-906, spec `2026-11-23-story-beats-between-levels-design.md`): a full-screen
 * layer that plays one clip inline (`playsInline`, never the phone's own player), with sound, without browser
 * controls. Skip is always there; when the clip ends it holds on its last frame with a Continue key.
 *
 * The player has just tapped (Continue), so sound usually may play. When the browser still refuses
 * `play()`, the poster shows with a Tap to play key (the tap is the gesture it wants). Under reduced motion
 * nothing plays by itself: the poster with Continue, and a Play the clip key for whoever wants it anyway.
 *
 * `onDone` is called once: `finished` after Continue at the end, `skipped` for Skip, Escape or Continue without
 * watching. `contained` draws the layer inside its parent and `start` freezes a phase (the style guide), `muted`
 * keeps the style guide quiet.
 */
type Phase = "starting" | "playing" | "refused" | "reduced" | "ended";
export type CutsceneStart = Exclude<Phase, "starting" | "playing">;

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(onChange: () => void): () => void {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const readReduced = () => window.matchMedia(REDUCED).matches;

const KEY =
  "ft-press ft-press-sm relative min-h-[44px] cursor-pointer rounded-full border-[3px] border-ft-ink px-5 font-ft-display text-[16px] text-ft-ink focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ft-gold";

export function CutsceneVideo({
  video,
  onDone,
  contained = false,
  start,
  muted = false,
}: {
  video: BeatVideo;
  onDone: (outcome: "finished" | "skipped") => void;
  contained?: boolean;
  /** Style guide only: show this phase and never start playing by itself. */
  start?: CutsceneStart;
  muted?: boolean;
}) {
  const captionId = useId();
  const reduce = useSyncExternalStore(subscribeReduced, readReduced, () => false);
  const [phase, setPhase] = useState<Phase>(start ?? "starting");
  const videoRef = useRef<HTMLVideoElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const ended = useRef(false);
  // Under reduced motion a clip that has not started yet waits on its poster.
  const shown: Phase = phase === "starting" && reduce ? "reduced" : phase;

  const finish = (outcome: "finished" | "skipped") => {
    if (ended.current) return;
    ended.current = true;
    videoRef.current?.pause();
    onDone(outcome);
  };

  // Try to play with sound once; a refusal shows the poster and its Tap to play key.
  useEffect(() => {
    if (phase !== "starting" || reduce) return;
    const v = videoRef.current;
    if (!v) return;
    let cancelled = false;
    v.muted = muted;
    const p = v.play();
    if (p && typeof p.then === "function") {
      p.then(
        () => {
          if (!cancelled) setPhase("playing");
        },
        () => {
          if (!cancelled) setPhase("refused");
        },
      );
    }
    return () => {
      cancelled = true;
    };
  }, [phase, reduce, muted]);

  // Play from a tap (the gesture a browser wants before it allows sound).
  const playNow = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
    setPhase("playing");
    void v.play()?.catch(() => setPhase("refused"));
  };

  // Focus the main key of each phase; give focus back when the layer goes.
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
  }, [shown]);
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => before?.focus?.();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      finish("skipped");
    }
  };

  const poster = shown === "refused" || shown === "reduced";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Story clip"
      aria-describedby={captionId}
      onKeyDown={onKeyDown}
      data-cutscene={shown}
      className={`${contained ? "absolute" : "fixed"} inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-ft-shadow px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] text-ft-text`}
    >
      <div className="relative w-full max-w-[960px] overflow-hidden rounded-[22px] border-4 border-ft-ink bg-black shadow-[0_6px_0_#0d0624]">
        <video
          ref={videoRef}
          src={video.src}
          poster={video.poster}
          playsInline
          preload="auto"
          disablePictureInPicture
          controls={false}
          muted={muted}
          onEnded={() => setPhase("ended")}
          aria-hidden
          className="block aspect-video max-h-[calc(100svh-180px)] w-full bg-black object-contain"
        />
        {poster && (
          <div className="absolute inset-0 grid place-items-center bg-[rgba(13,6,36,0.35)]">
            <button
              ref={shown === "refused" ? mainRef : undefined}
              type="button"
              onClick={playNow}
              aria-label={shown === "refused" ? "Tap to play the clip" : "Play the clip"}
              className="ft-press ft-press-md relative grid size-[84px] cursor-pointer place-items-center rounded-full border-4 border-ft-ink bg-ft-teal focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ft-gold"
            >
              <svg aria-hidden viewBox="0 0 24 24" width={38} height={38}>
                <path d="M8 5.5 L19 12 L8 18.5 Z" fill="#1a1340" stroke="#1a1340" strokeWidth={2} strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <p id={captionId} className={poster ? "m-0 max-w-[520px] text-center text-[15px] font-bold" : "sr-only"}>
        {shown === "refused" ? `Tap to play. ${video.caption}` : video.caption}
      </p>

      <div className="flex min-h-[52px] items-center justify-center gap-3">
        {shown === "ended" || shown === "reduced" ? (
          <button
            ref={mainRef}
            type="button"
            onClick={() => finish(shown === "ended" ? "finished" : "skipped")}
            className={`${KEY} min-w-[140px] bg-ft-gold`}
          >
            Continue
          </button>
        ) : (
          <button ref={shown === "refused" ? undefined : mainRef} type="button" onClick={() => finish("skipped")} className={`${KEY} min-w-[96px] bg-ft-cream`}>
            Skip
          </button>
        )}
      </div>
    </div>
  );
}
