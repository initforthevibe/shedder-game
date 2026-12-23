"use client";

import { FeltSwitch } from "@/components/ui/FeltSwitch";

/**
 * The room's "SHIT series" switch (DEV-541) on the cream cards of /play and the lobby editor:
 * the shithead of every game earns the next letter of S-H-I-T, and whoever spells SHIT first is
 * the official shithead and the series ends.
 */
export function SeriesSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="space-y-2">
      <FeltSwitch tone="card" label="SHIT series" on={on} onToggle={() => onChange(!on)} />
      <p className="m-0 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
        {on
          ? "The shithead of each game gets the next letter of S-H-I-T. First to spell SHIT is the official shithead."
          : "Off: every game stands alone."}
      </p>
    </div>
  );
}
