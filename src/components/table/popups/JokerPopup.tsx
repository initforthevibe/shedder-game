"use client";

import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { blockLabel } from "@/lib/game/powerUpKeys";
import { PillButton } from "@/components/ui/PillButton";
import { nameFor, playerFor } from "../parts-helpers";
import { jokerVictimSeat } from "./jokerVictim";
import { useTableSizes } from "../tableSizesContext";
import { useWindowLine } from "./useWindowLine";
import { focusTile, PopupAvatar, TablePopup } from "./TablePopup";
import { useSendLatch } from "./useSendLatch";

/** Counter window length shown by the bar. */
export const JOKER_TOTAL_MS = 6000;

/**
 * Joker stand-off pop-up: who threw, the chain as small avatars, who eats the pile if nobody
 * counters, and (when you hold a joker) the counter button. Sends `{ type: "counterJoker", cardId }` with the first legal joker.
 * The player who eats also gets Accept (`{ type: "acceptJoker" }`): eat now instead of waiting out
 * the window, the same result as the timeout. Cream, its own colour beside the red Counter.
 */
export function JokerPopup({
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
  // A player holding a Joker Blocker gets the Block line instead of the general joker line (decided once, on open).
  const hint = useWindowLine(legal.canBlockJoker ? "win.block" : "win.joker");
  const interrupt = view.interrupt;
  if (!interrupt || interrupt.kind !== "joker") return null;

  const canCounter = legal.counterJokerCardIds.length > 0;
  const playerAt = (seat: number) => playerFor(players, view.seats[seat]?.playerId ?? "");
  const nameAt = (seat: number) => (seat === view.youSeat ? "You" : nameFor(playerAt(seat)));
  const chain = interrupt.chain;
  const victim = jokerVictimSeat(view, chain);
  const victimIsYou = victim === view.youSeat;
  const thrower = chain[0];

  return (
    <TablePopup
      title="Joker stand-off"
      tone="hero"
      deadline={interrupt.deadline}
      totalMs={JOKER_TOTAL_MS}
      serverNow={serverNow}
      autoFocus={autoFocus}
      needsAction={canCounter || legal.canBlockJoker}
      hint={hint}
    >
      <p className={popup.body}>{thrower === view.youSeat ? "You threw" : `${nameAt(thrower)} threw`} a joker</p>
      <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-x-1 gap-y-1 p-0" aria-label="Chain of jokers">
        {chain.map((seat, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden className="font-ft-display text-[16px] leading-none">&rsaquo;</span>}
            <PopupAvatar player={playerAt(seat)} name={nameAt(seat)} size={popup.avatarPx} />
          </li>
        ))}
      </ul>
      {victimIsYou ? (
        <p className={`rounded-full border-2 border-ft-ink bg-ft-red px-3 py-0.5 font-ft-display ${popup.chip} font-normal text-white`}>
          You eat the pile
        </p>
      ) : (
        <p className={popup.body}>{nameAt(victim)} eats the pile</p>
      )}
      {canCounter && (
        <PillButton
          variant="danger"
          size="sm"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={(e) => {
            focusTile(e.currentTarget);
            void run(() => send({ type: "counterJoker", cardId: legal.counterJokerCardIds[0] }));
          }}
        >
          Counter with a joker
        </PillButton>
      )}
      {(legal.canBlockJoker || victimIsYou) && (
        // Block (blue) sits beside Accept so the pop-up stays no taller than with Counter and Accept alone.
        <div className="flex w-full gap-1.5">
          {legal.canBlockJoker && (
            <PillButton
              variant="blue"
              size="sm"
              className="min-h-11 min-w-0 flex-1"
              disabled={pending}
              onClick={(e) => {
                focusTile(e.currentTarget);
                void run(() => send({ type: "blockJoker" }));
              }}
            >
              {blockLabel(view)}
            </PillButton>
          )}
          {victimIsYou && (
            <PillButton
              variant="secondary"
              size="sm"
              className="min-h-11 min-w-0 flex-1"
              disabled={pending}
              onClick={(e) => {
                focusTile(e.currentTarget);
                void run(() => send({ type: "acceptJoker" }));
              }}
            >
              Accept
            </PillButton>
          )}
        </div>
      )}
    </TablePopup>
  );
}
