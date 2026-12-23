"use client";

import { useState } from "react";
import { CutsceneVideo, type CutsceneStart } from "@/components/journey/CutsceneVideo";
import { beatFor } from "@/lib/journey/beats";

/** DEV-906: the story clip between levels in every state, each in a phone-sized frame. Muted here; nothing is stored or sent. */

const CLIP = beatFor(1)!.video!;

const FROZEN: { label: string; start: CutsceneStart }[] = [
  { label: "Sound refused by the browser: poster, Tap to play, Skip", start: "refused" },
  { label: "Reduced motion: poster, Continue (Play the clip is optional)", start: "reduced" },
  { label: "Clip ended: Continue", start: "ended" },
];

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 max-w-[375px] font-ft-body text-[13px] font-bold uppercase tracking-wide text-ft-text/70">{label}</p>
      <div className="relative h-[640px] w-[375px] overflow-hidden rounded-[24px] border-[3px] border-ft-ink bg-ft-felt">{children}</div>
    </div>
  );
}

/** Plays the real clip, muted; Replay remounts it after Skip or Continue. */
function PlayingDemo() {
  const [run, setRun] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  return (
    <Frame label="Playing (muted in the style guide): Skip, then Continue at the end">
      {done ? (
        <div className="grid h-full place-items-center p-6 text-center">
          <div>
            <p className="m-0 mb-3 font-ft-display text-[18px]">Ended: {done}</p>
            <button
              type="button"
              onClick={() => {
                setDone(null);
                setRun((n) => n + 1);
              }}
              className="ft-press ft-press-sm relative min-h-[44px] cursor-pointer rounded-full border-[3px] border-ft-ink bg-ft-cream px-5 font-ft-display text-ft-ink"
            >
              Replay
            </button>
          </div>
        </div>
      ) : (
        <CutsceneVideo key={run} video={CLIP} onDone={setDone} contained muted />
      )}
    </Frame>
  );
}

export function CutsceneVideoStates() {
  return (
    <div className="flex flex-wrap gap-6">
      <PlayingDemo />
      {FROZEN.map(({ label, start }) => (
        <Frame key={label} label={label}>
          <CutsceneVideo video={CLIP} onDone={() => {}} contained start={start} muted />
        </Frame>
      ))}
    </div>
  );
}
