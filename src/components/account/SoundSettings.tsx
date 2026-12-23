"use client";

import { SoundGroupSwitches } from "@/components/ui/SoundGroupSwitches";
import { useSound } from "@/lib/game/soundPref";

/**
 * The "Sound" section of the account page: the two group switches, stored on this device only.
 * They read and write the same store as the table menu, so the two stay in sync.
 */
export function SoundSettings() {
  const [master] = useSound();
  return (
    <section aria-labelledby="sound-settings-title" className="mb-6 mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="sound-settings-title" className="font-ft-display text-[24px] font-normal leading-none">
        Sound
      </h2>
      <p className="mb-3 mt-2 font-ft-body text-[15px] font-medium text-ft-ink/70">
        These settings are for this device only.
        {!master && " Sound is switched off in the table menu, so nothing plays until you switch it on there."}
      </p>
      <SoundGroupSwitches tone="card" />
    </section>
  );
}
