"use client";

import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { nameFor, playerFor } from "../parts-helpers";
import { useTableSizes } from "../tableSizesContext";
import { useWindowLine } from "./useWindowLine";
import { focusTile, PopupAvatar, TablePopup } from "./TablePopup";
import { useSendLatch } from "./useSendLatch";

/** Nomination window length shown by the bar. */
export const NOMINATION_TOTAL_MS = 20000;

/**
 * Ace nomination pop-up. The nominator gets one button per legal target (a `nominate` action
 * with `targetSeat`); everyone else just sees who is picking.
 */
export function NominationPopup({
  view,
  legal,
  players,
  send,
  serverNow,
  autoFocus,
}: {
  view: GameView;
  legal: LegalActions;
  players: PlayerInfo[];
  send: (action: Record<string, unknown>) => Promise<void>;
  serverNow: () => number;
  autoFocus?: boolean;
}) {
  const { pending, run } = useSendLatch();
  const { popup } = useTableSizes();
  const hint = useWindowLine("win.nomination");
  const interrupt = view.interrupt;
  if (!interrupt || interrupt.kind !== "nomination") return null;

  const playerAt = (seat: number) => playerFor(players, view.seats[seat]?.playerId ?? "");
  const nameAt = (seat: number) => (seat === view.youSeat ? "You" : nameFor(playerAt(seat)));
  const isNominator = legal.nominationTargets.length > 0;

  return (
    <TablePopup
      title={isNominator ? "Pick who answers the ace" : "Ace nomination"}
      tone="gold"
      deadline={interrupt.deadline}
      totalMs={NOMINATION_TOTAL_MS}
      serverNow={serverNow}
      autoFocus={autoFocus}
      needsAction={isNominator}
      hint={hint}
    >
      {isNominator ? (
        <div className="grid w-full grid-cols-2 gap-2">
          {legal.nominationTargets.map((targetSeat) => (
            <button
              key={targetSeat}
              type="button"
              disabled={pending}
              onClick={(e) => {
                focusTile(e.currentTarget);
                void run(() => send({ type: "nominate", targetSeat }));
              }}
              className={`ft-press ft-press-sm relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-[3px] border-ft-ink bg-ft-cream py-1 pl-1 pr-2.5 text-left font-ft-display ${popup.pick} font-normal leading-none text-ft-ink`}
            >
              <PopupAvatar player={playerAt(targetSeat)} name={nameAt(targetSeat)} size={popup.avatarPx} decorative />
              <span className="min-w-0 flex-1 truncate">{nameAt(targetSeat)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className={`py-1 ${popup.line}`}>{nameAt(interrupt.nominator)} is picking who answers the ace</p>
      )}
    </TablePopup>
  );
}
