"use client";

import { useEffect, useRef } from "react";
import { CoachBalloon } from "./CoachBalloon";
import { TipBanner } from "./TipBanner";
import { TIPS, type Tip, type TipId } from "@/lib/game/tips/catalogue";
import { nextTip, resolveTip, tipSituation, tipsBlocked, type TipSituation } from "@/lib/game/tips/nextTip";
import { markTipSeen, setTipsOn, useTips } from "@/lib/game/tips/tipsPref";

/**
 * The table's current first-time tip. `blocked` hides it (a sheet, a pop-up that needs you, a
 * showdown, game over) without marking it seen. A `step` tip that was on screen counts as seen
 * as soon as it stops being the current tip (you swapped, played, picked up, the turn ended);
 * a `gotIt` tip only through "Got it".
 */
export function useTableTip(situation: TipSituation, blocked: boolean): {
  tip: Tip | null;
  gotIt: () => void;
  hide: () => void;
} {
  const tips = useTips();
  const candidate: TipId | null = tips.on ? nextTip(situation, tips.seen) : null;
  const visible = blocked ? null : candidate;
  const shown = useRef<TipId | null>(null);

  useEffect(() => {
    const prev = shown.current;
    if (prev !== null && prev !== candidate) {
      if (TIPS[prev].end === "step") markTipSeen(prev);
      shown.current = null;
    }
    if (visible !== null) shown.current = visible;
  }, [candidate, visible]);

  return {
    tip: visible ? resolveTip(visible, situation) : null,
    gotIt: () => {
      if (visible) markTipSeen(visible);
    },
    hide: () => setTipsOn(false),
  };
}

/**
 * The table's tip as its own component, so `TableStage` hands over its values as props (the
 * React Compiler treats props as read-only; a plain call with the hand and the legal actions
 * would make it skip optimising the whole stage).
 */
export function TableTip({
  situation,
  blocked,
}: {
  situation: Parameters<typeof tipSituation>[0];
  blocked: Parameters<typeof tipsBlocked>[0];
}) {
  const { tip, gotIt, hide } = useTableTip(tipSituation(situation), tipsBlocked(blocked));
  if (!tip) return null;
  // Card tips are about the pile: a compact banner in the message lane above it. The others point
  // at your cards or a control and keep the balloon, with its Hide tips key.
  return tip.target === "pile" ? <TipBanner tip={tip} onGotIt={gotIt} /> : <CoachBalloon tip={tip} onGotIt={gotIt} onHide={hide} />;
}
