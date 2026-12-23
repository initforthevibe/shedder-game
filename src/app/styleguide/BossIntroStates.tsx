"use client";

import { BossIntro } from "@/components/journey/BossIntro";
import { BOSS_INTROS } from "@/lib/journey/bossIntros";

/** DEV-762: every boss intro as it shows before the fight (the still while no clip is made), muted. */
export function BossIntroStates() {
  return (
    <div className="flex flex-wrap gap-6">
      {BOSS_INTROS.map((intro) => (
        <div key={intro.level} className="relative h-[640px] w-[340px] overflow-hidden rounded-2xl">
          <BossIntro intro={intro} contained muted onDone={() => {}} />
        </div>
      ))}
    </div>
  );
}
