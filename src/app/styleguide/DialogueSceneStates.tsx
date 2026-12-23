"use client";

import { DialogueScene } from "@/components/journey/DialogueScene";
import type { SceneLine } from "@/lib/journey/scenes";
import { SCENES } from "@/lib/journey/scenes";

/** DEV-825 (beats DEV-906): the dialogue scene in every state, each in a phone-sized frame. Sample lines only; nothing is stored or sent. */

const GRANDMA = SCENES["grandma-intro"].lines;
const PROLOGUE = SCENES.prologue.lines;
const BEAT = SCENES["beat-1"].lines;
const LOCKED_KING: readonly SceneLine[] = [
  { speaker: "Lord Shithead", avatar: "lordshithead", text: "You again. The Aces are mine and I am keeping them." },
  { speaker: "Lord Shithead", avatar: "lordshithead", text: "Come and take them, if you can." },
];

const STATES: { label: string; lines: readonly SceneLine[]; start: { line: number; complete: boolean }; unlocked?: ReadonlySet<string> }[] = [
  { label: "Typing (first line just started)", lines: GRANDMA, start: { line: 0, complete: false } },
  { label: "Line complete (bouncing arrow)", lines: GRANDMA, start: { line: 0, complete: true } },
  { label: "Speaker's second line", lines: GRANDMA, start: { line: 1, complete: true } },
  { label: "Grandma explains why she stays home", lines: GRANDMA, start: { line: 4, complete: true } },
  { label: "Last line (the tap ends the scene)", lines: GRANDMA, start: { line: GRANDMA.length - 1, complete: true } },
  { label: "Story beat: Grandma is calling (first line)", lines: BEAT, start: { line: 0, complete: true } },
  { label: "Story beat: a later line (no tag)", lines: BEAT, start: { line: 2, complete: true } },
  { label: "Narration (prologue: italic, no portrait, no tag)", lines: PROLOGUE, start: { line: 0, complete: true } },
  { label: "Locked premium speaker (blurred, ???)", lines: LOCKED_KING, start: { line: 0, complete: true } },
  { label: "Same speaker, unlocked", lines: LOCKED_KING, start: { line: 0, complete: true }, unlocked: new Set(["lordshithead"]) },
];

export function DialogueSceneStates() {
  return (
    <div className="flex flex-wrap gap-6">
      {STATES.map(({ label, lines, start, unlocked }) => (
        <div key={label}>
          <p className="mb-2 max-w-[375px] font-ft-body text-[13px] font-bold uppercase tracking-wide text-ft-text/70">{label}</p>
          {/* A phone-sized frame; `contained` keeps the layer inside it. The frame ignores the end of the scene. */}
          <div className="relative h-[640px] w-[375px] overflow-hidden rounded-[24px] border-[3px] border-ft-ink bg-ft-felt">
            <DialogueScene lines={lines} label={label} onDone={() => {}} unlocked={unlocked} contained start={start} />
          </div>
        </div>
      ))}
    </div>
  );
}
