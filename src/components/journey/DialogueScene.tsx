"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { avatarUrl } from "@/lib/avatars";
import { initialScene, stepScene, visibleChars, CHARS_PER_SECOND, type SceneAction, type SceneEnd, type SceneState } from "@/lib/journey/sceneFlow";
import { lineLook, type SceneLine } from "@/lib/journey/scenes";

/**
 * One dialogue scene (DEV-825, spec 2026-11-21-dialogue-scenes-and-aceless-start-design.md): a full-screen
 * layer that dims what is behind, a big square portrait of the speaker (at most 40vh), a cream felt-sticker text
 * box with the speaker's name in the brand orange, text that types in at about 40 characters a second. A tap while
 * it types completes the line, a tap on a complete line goes on, the last tap ends the scene. Skip is always
 * there (44px target); Escape skips, Enter or Space goes on.
 *
 * Accessible: a labelled modal dialog, focus held inside until it ends and given back after, the full line in a
 * polite live region at once (the typing is visual only). Reduced motion: whole line at once, no bounce, no fade.
 * No layout shift: the text box reserves the height of the tallest line of the scene from the start, the portrait
 * box is a fixed square, and a speaker change swaps the picture with an opacity fade only. A premium character the
 * viewer has not unlocked is the same blurred "???" as on the level sheet (`unlocked`). A line's `tag` (DEV-906, "Grandma
 * is calling" on a story beat) is a small sticker on the text box's top edge, outside the flow. `contained` draws the layer
 * inside its parent (the style guide) instead of over the window; `start` freezes a state for the style guide.
 */
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void): () => void {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const NONE: ReadonlySet<string> = new Set();
const readReduced = () => window.matchMedia(REDUCED).matches;

export function DialogueScene({
  lines,
  label,
  onDone,
  unlocked,
  contained = false,
  start,
}: {
  lines: readonly SceneLine[];
  /** The dialog's accessible name, e.g. "The story so far". */
  label: string;
  /** Called once when the scene ends, by the last tap or a skip (with the line it was skipped on). */
  onDone: (end: SceneEnd) => void;
  /** The viewer's unlocked characters, for the mystery rule. Default: nothing unlocked. */
  unlocked?: ReadonlySet<string>;
  contained?: boolean;
  /** Style guide only: begin on this line, typing finished or not. */
  start?: { line: number; complete: boolean };
}) {
  const reduce = useSyncExternalStore(subscribeReduced, readReduced, () => false);
  const [state, setState] = useState<SceneState>(() => (start ? { line: start.line, complete: start.complete } : initialScene(false)));
  const ended = useRef(false);
  const panelRef = useRef<HTMLButtonElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const owned = unlocked ?? NONE;

  // Reduced motion shows every line whole: a line that is up while the preference is on counts as complete.
  const complete = reduce || state.complete;
  const line = lines[Math.min(state.line, lines.length - 1)];
  const look = lineLook(line, owned);
  const last = state.line >= lines.length - 1;
  const hasPortrait = lines.some((l) => l.avatar !== null);

  const act = useCallback(
    (action: SceneAction) => {
      if (ended.current) return;
      const step = stepScene({ line: state.line, complete }, action, lines.length, reduce);
      if (step.end) {
        ended.current = true;
        onDone(step.end);
        return;
      }
      setState(step.state);
    },
    [state.line, complete, lines.length, reduce, onDone],
  );

  // Focus: into the dialog on open (the text box key, so Enter and Space work natively) and back afterwards.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();
    return () => before?.focus?.();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      act("skip");
    } else if (e.key === "Tab") {
      // Keep focus inside: the text box key and Skip are the only two stops.
      const order = [panelRef.current, skipRef.current].filter((el): el is HTMLButtonElement => el !== null);
      const at = order.indexOf(document.activeElement as HTMLButtonElement);
      const next = (at + (e.shiftKey ? -1 : 1) + order.length) % order.length;
      e.preventDefault();
      order[next]?.focus();
    } else if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
      e.preventDefault();
      act("tap");
    }
  };

  const portraitSize = "min(40vh, 320px)";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onClick={() => act("tap")}
      className={`${contained ? "absolute" : "fixed"} inset-0 z-50 flex cursor-pointer flex-col items-center justify-end gap-3 overflow-hidden bg-[rgba(13,6,36,0.78)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] text-ft-ink`}
    >
      {hasPortrait && (
        <div className="flex min-h-0 flex-1 items-end justify-center" aria-hidden>
          <div className="relative" style={{ width: portraitSize, height: portraitSize }}>
            {look.avatar && (
              <div key={`${look.avatar}-${look.mystery}`} className="ft-scene-fade absolute inset-0">
                <AvatarRing
                  src={avatarUrl(look.avatar) ?? ""}
                  alt=""
                  size={0}
                  bg="#6b3fa0"
                  mystery={look.mystery}
                  rarity={look.rarity}
                  className="!h-full !w-full !rounded-[28px]"
                />
              </div>
            )}
          </div>
        </div>
      )}
      <div className="relative w-full max-w-[520px]">
        <button
          ref={panelRef}
          type="button"
          aria-label={`${look.avatar ? `${look.name}. ` : ""}Continue`}
          className="relative block w-full cursor-pointer rounded-[22px] border-4 border-ft-ink bg-ft-cream px-4 pb-3.5 pt-3 text-left shadow-[0_6px_0_#1a1340] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ft-gold"
        >
          {line.tag ? (
            <span
              data-scene-tag
              className="absolute -top-4 left-3 -rotate-2 rounded-full border-2 border-ft-ink bg-ft-gold px-2.5 py-0.5 font-ft-display text-[13px] leading-tight text-ft-ink shadow-[2px_2px_0_#1a1340]"
            >
              {line.tag}
            </span>
          ) : null}
          {look.avatar ? (
            <b className="mb-0.5 block min-h-[22px] font-ft-display text-[18px] font-normal leading-tight text-[#b3541e]">{look.name}</b>
          ) : null}
          {/* All lines stacked invisibly in one grid cell: the box is as tall as the tallest line from the start. */}
          <span className="grid" aria-hidden>
            {lines.map((l, i) => (
              <span key={i} className={`invisible col-start-1 row-start-1 block pr-6 text-[16px] leading-snug ${l.avatar ? "font-bold" : "font-semibold italic"}`}>
                {l.text}
              </span>
            ))}
            <TypedLine key={state.line} text={line.text} narration={line.avatar === null} complete={complete} onTyped={() => act("typed")} />
          </span>
          <span
            aria-hidden
            className={`absolute bottom-2.5 right-3.5 text-[18px] leading-none text-[#b3541e] ${complete ? "ft-scene-arrow" : "invisible"}`}
          >
            {last ? "■" : "▼"}
          </span>
        </button>
        <span className="sr-only" aria-live="polite">
          {line.tag ? `${line.tag}. ` : ""}
          {look.avatar ? `${look.name}: ` : ""}
          {line.text}
        </span>
      </div>
      <button
        ref={skipRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          act("skip");
        }}
        className="ft-press ft-press-sm relative min-h-[44px] min-w-[96px] cursor-pointer rounded-full border-[3px] border-ft-ink bg-ft-cream px-5 font-ft-display text-[16px] text-ft-ink focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ft-gold"
      >
        Skip
      </button>
    </div>
  );
}

/** The visible text of one line: typed in at CHARS_PER_SECOND, or whole when `complete`. Remounted per line. */
function TypedLine({ text, narration, complete, onTyped }: { text: string; narration: boolean; complete: boolean; onTyped: () => void }) {
  const [shown, setShown] = useState(0);
  const onTypedRef = useRef(onTyped);
  useEffect(() => {
    onTypedRef.current = onTyped;
  });
  useEffect(() => {
    if (complete) return;
    const began = performance.now();
    const timer = window.setInterval(() => {
      const n = visibleChars(text, performance.now() - began, CHARS_PER_SECOND);
      setShown(n);
      if (n >= text.length) {
        window.clearInterval(timer);
        onTypedRef.current();
      }
    }, 25);
    return () => window.clearInterval(timer);
  }, [complete, text]);
  return (
    <span className={`col-start-1 row-start-1 block pr-6 text-[16px] leading-snug ${narration ? "font-semibold italic" : "font-bold"}`}>
      {complete ? text : text.slice(0, shown)}
    </span>
  );
}
