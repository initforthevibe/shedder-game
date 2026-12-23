"use client";

import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { nameFor, playerFor } from "../parts-helpers";
import { interruptAnnouncement } from "./interruptState";
import { JokerPopup } from "./JokerPopup";
import { NominationPopup } from "./NominationPopup";
import { SlapPopup } from "./SlapPopup";

type Send = (action: Record<string, unknown>) => Promise<void>;

/**
 * The pop-up for whichever interrupt is running (slap window, joker stand-off, ace
 * nomination), or nothing. Each is keyed by its own situation, so a new window or a longer
 * joker chain starts fresh (state reset, focus moves to the main button again).
 */
export function InterruptPopup({
  view,
  legal,
  players,
  send,
  serverNow,
}: {
  view: GameView;
  legal: LegalActions;
  players: PlayerInfo[];
  send: Send;
  serverNow: () => number;
}) {
  const it = view.interrupt;
  if (!it) return null;
  if (view.phase === "slapWindow" && it.kind === "slap") {
    return <SlapPopup key={it.deadline} view={view} legal={legal} send={send} serverNow={serverNow} />;
  }
  if (view.phase === "jokerStandoff" && it.kind === "joker") {
    return (
      <JokerPopup key={`${it.deadline}:${it.chain.length}`} view={view} legal={legal} players={players} send={send} serverNow={serverNow} />
    );
  }
  if (view.phase === "aceNomination" && it.kind === "nomination") {
    return <NominationPopup key={it.deadline} view={view} legal={legal} players={players} send={send} serverNow={serverNow} />;
  }
  return null;
}

/**
 * Screen-reader side of the pop-ups: an alert region for the ones that need you and a polite
 * status for the ones you only watch, always mounted, text only while the interrupt lasts.
 * Keep it outside the stage's `inert` subtree (like MomentsAnnouncer), so a watch pop-up is
 * still announced while a sheet is open.
 */
export function InterruptAnnouncer({
  view,
  legal,
  players,
}: {
  view: GameView;
  legal: LegalActions;
  players: PlayerInfo[];
}) {
  const nameOf = (seat: number) =>
    seat === view.youSeat ? "You" : nameFor(playerFor(players, view.seats[seat]?.playerId ?? ""));
  const a = interruptAnnouncement(view, legal, nameOf);
  return (
    <>
      <p role="alert" className="sr-only">{a?.assertive ? a.text : ""}</p>
      <p role="status" aria-live="polite" className="sr-only">{a && !a.assertive ? a.text : ""}</p>
    </>
  );
}
