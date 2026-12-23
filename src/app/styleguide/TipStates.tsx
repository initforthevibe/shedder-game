"use client";

import { CoachBalloon } from "@/components/table/CoachBalloon";
import { TipBanner } from "@/components/table/TipBanner";
import { resolveTip } from "@/lib/game/tips/nextTip";
import { TIPS, TIP_IDS, WINDOW_LINES, WINDOW_LINE_IDS, tipText } from "@/lib/game/tips/catalogue";

/**
 * Every first-time tip as its balloon, in place (on the table it sits next to its target:
 * your table cards, the pile, the Sort/Group chips, the emote button or the menu button). Card
 * tips show a sample rank (the table's own rank fills `{rank}`), then the one-line hints inside
 * the slap, joker and nomination pop-ups.
 */
export function TipStates() {
  return (
    <div className="grid gap-x-3 gap-y-6 sm:grid-cols-2" data-testid="tip-states">
      {TIP_IDS.map((id) => (
        <div key={id} className="rounded-[24px] border-[3px] border-ft-ink bg-ft-panel px-3 pb-6 pt-3">
          <p className="mb-2 font-ft-body text-[13px] text-ft-text/80">
            {id} · next to {TIPS[id].target} · ends on {TIPS[id].end === "step" ? "the next step" : "Got it"}{TIPS[id].target === "pile" ? " · banner in the message lane" : ""}
          </p>
          {TIPS[id].target === "pile" ? (
            <TipBanner tip={resolveTip(id, { played: { id: id as "card.burn", rank: "10" } })} onGotIt={() => {}} inline />
          ) : (
            <CoachBalloon tip={tipText(TIPS[id], "10")} onGotIt={() => {}} onHide={() => {}} inline />
          )}
        </div>
      ))}
      {WINDOW_LINE_IDS.map((id) => (
        <div key={id} className="rounded-[24px] border-[3px] border-ft-ink bg-ft-panel px-3 pb-4 pt-3">
          <p className="mb-2 font-ft-body text-[13px] text-ft-text/80">{id} · a line inside the pop-up, shown once per device</p>
          <p className="m-0 rounded-[14px] bg-ft-cream px-3 py-2 text-center font-ft-body text-[12px] font-semibold leading-snug text-ft-ink">
            {WINDOW_LINES[id]}
          </p>
        </div>
      ))}
    </div>
  );
}
