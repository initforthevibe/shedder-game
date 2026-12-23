"use client";

import type { SoundGroup } from "@/lib/game/soundGroups";
import { useSoundGroup } from "@/lib/game/soundPref";

/** The two switches' labels and one-line explanations. */
export const SOUND_GROUP_COPY: Record<SoundGroup, { label: string; hint: string }> = {
  reminders: { label: "Reminders", hint: "Clock warning, winner and shithead sounds" },
  effects: { label: "Effects", hint: "Stickers and showdown sounds" },
};

const ORDER: readonly SoundGroup[] = ["reminders", "effects"];

/** `table`: on the dark felt (the table menu). `card`: on the cream account card. */
type Tone = "table" | "card";

function GroupSwitch({ group, tone }: { group: SoundGroup; tone: Tone }) {
  const [on, setOn] = useSoundGroup(group);
  const copy = SOUND_GROUP_COPY[group];
  const table = tone === "table";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setOn(!on)}
      className={`ft-press ft-press-sm relative flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-[18px] border-[3px] border-ft-ink px-4 py-1.5 text-left ${
        table ? "bg-ft-panel" : "bg-ft-face"
      }`}
    >
      <span className="min-w-0">
        <span className={`block font-ft-display text-[16px] leading-tight ${table ? "text-ft-text" : "text-ft-ink"}`}>
          {copy.label}
        </span>
        <span className={`block font-ft-body text-[13px] font-semibold leading-tight ${table ? "text-ft-text/75" : "text-ft-ink/70"}`}>
          {copy.hint}
        </span>
      </span>
      <span aria-hidden className="flex flex-none items-center gap-2">
        <span className={`font-ft-display text-[14px] ${table ? "text-ft-text/85" : "text-ft-ink/80"}`}>{on ? "On" : "Off"}</span>
        <span className={`relative h-7 w-12 rounded-full border-[3px] border-ft-ink transition-colors ${on ? "bg-ft-teal" : "bg-ft-hero"}`}>
          <span
            className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full border-2 border-ft-ink bg-ft-cream transition-transform motion-reduce:transition-none ${on ? "translate-x-5" : "translate-x-0"}`}
          />
        </span>
      </span>
    </button>
  );
}

/** The Reminders and Effects switches, per device. They read and write the same store everywhere. */
export function SoundGroupSwitches({ tone }: { tone: Tone }) {
  return (
    <div className="flex flex-col gap-2.5" data-testid="sound-group-switches">
      {ORDER.map((g) => (
        <GroupSwitch key={g} group={g} tone={tone} />
      ))}
    </div>
  );
}
