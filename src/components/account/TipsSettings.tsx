"use client";

import { FeltSwitch } from "@/components/ui/FeltSwitch";
import { PillButton } from "@/components/ui/PillButton";
import { resetTips, setTipsOn, useTips } from "@/lib/game/tips/tipsPref";

/**
 * The "Tips" section of the account page: the first-time tips switch and "Show tips again", kept
 * on this device only. Same store as the table menu's Tips switch, so the two stay in sync.
 */
export function TipsSettings() {
  const tips = useTips();
  const anySeen = tips.seen.size > 0 || tips.tour;
  return (
    <section aria-labelledby="tips-settings-title" className="mb-6 mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="tips-settings-title" className="font-ft-display text-[24px] font-normal leading-none">
        Tips
      </h2>
      <p className="mb-3 mt-2 font-ft-body text-[15px] font-medium text-ft-ink/70">
        Short hints the first time something happens at the table. This setting is for this device only.
      </p>
      <div className="space-y-3">
        <FeltSwitch tone="card" label="Tips" on={tips.on} onToggle={() => setTipsOn(!tips.on)} />
        {anySeen && (
          <PillButton variant="secondary" size="sm" onClick={resetTips}>
            Show tips again
          </PillButton>
        )}
      </div>
    </section>
  );
}
