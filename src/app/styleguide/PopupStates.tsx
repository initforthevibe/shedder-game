"use client";

import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { Interrupt } from "@/engine/types";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { JokerPopup } from "@/components/table/popups/JokerPopup";
import { NominationPopup } from "@/components/table/popups/NominationPopup";
import { SlapPopup } from "@/components/table/popups/SlapPopup";

/**
 * The three interrupt pop-ups on a felt-sized frame, each in the state where you must act and
 * the one where you only watch. The clock is frozen, so a countdown reads the same on every
 * render (and turns red inside the last five seconds, as it does live). Tap the slap button to
 * see "Slapped! Waiting…". Pop-ups here never take focus (several are on the page at once).
 */
const DEADLINE = 1_000_000;
const send = async () => {};

const PLAYERS: PlayerInfo[] = [
  { profile_id: "p0", display_name: "Pascal", avatar: "gorilla" },
  { profile_id: "p1", display_name: "Mara", avatar: "frog" },
  { profile_id: "p2", display_name: "Kit", avatar: "punk" },
  { profile_id: "p3", display_name: "Jo", avatar: "granny" },
];

const legal = (over: Partial<LegalActions>): LegalActions => ({
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false, ...over,
});

const view = (phase: GameView["phase"], interrupt: Interrupt): GameView =>
  ({
    phase,
    interrupt,
    youSeat: 0,
    direction: 1,
    seats: PLAYERS.map((p) => ({ playerId: p.profile_id, out: false })),
  }) as unknown as GameView;

/** `remaining` ms left on the frozen clock. */
const clock = (remaining: number) => () => DEADLINE - remaining;

const slapV = view("slapWindow", { kind: "slap", deadline: DEADLINE, taps: [], resumeSeat: 1, resumeGoAgain: false });
const jokerV = (chain: number[]) => view("jokerStandoff", { kind: "joker", deadline: DEADLINE, chain });
const nomV = view("aceNomination", { kind: "nomination", deadline: DEADLINE, nominator: 2 });
const nomMine = { ...nomV, interrupt: { kind: "nomination", deadline: DEADLINE, nominator: 0 } } as GameView;

const STATES: { label: string; node: React.ReactNode }[] = [
  {
    label: "Slap: you can slap",
    node: <SlapPopup view={slapV} legal={legal({ canSlap: true })} send={send} serverNow={clock(1800)} autoFocus={false} />,
  },
  {
    label: "Slap: you watch",
    node: <SlapPopup view={slapV} legal={legal({})} send={send} serverNow={clock(1800)} autoFocus={false} />,
  },
  {
    label: "Joker: you can counter (Mara eats if you do not)",
    node: (
      <JokerPopup view={jokerV([2])} legal={legal({ counterJokerCardIds: ["sg-j1"] })} players={PLAYERS} send={send} serverNow={clock(4200)} autoFocus={false} />
    ),
  },
  {
    label: "Joker: you can counter, and you eat if nobody does (Counter, or Accept to eat now)",
    node: (
      <JokerPopup view={jokerV([3, 0, 1])} legal={legal({ counterJokerCardIds: ["sg-j1"] })} players={PLAYERS} send={send} serverNow={clock(4200)} autoFocus={false} />
    ),
  },
  {
    label: "Joker: thrown at you, no joker to counter (Accept eats now, else the timer does)",
    node: <JokerPopup view={jokerV([3])} legal={legal({})} players={PLAYERS} send={send} serverNow={clock(4200)} autoFocus={false} />,
  },
  {
    label: "Joker: thrown at you, you hold a Joker Blocker (Block (1) beside Accept, with the Block line)",
    node: (
      <JokerPopup
        view={{ ...jokerV([3]), myPowerUps: { blockers: 1, draws: 0 } } as GameView}
        legal={legal({ canBlockJoker: true })}
        players={PLAYERS}
        send={send}
        serverNow={clock(4200)}
        autoFocus={false}
      />
    ),
  },
  {
    label: "Joker: thrown at you, you can counter and block (the tallest this pop-up gets)",
    node: (
      <JokerPopup
        view={{ ...jokerV([3]), myPowerUps: { blockers: 2, draws: 0 } } as GameView}
        legal={legal({ counterJokerCardIds: ["sg-j1"], canBlockJoker: true })}
        players={PLAYERS}
        send={send}
        serverNow={clock(4200)}
        autoFocus={false}
      />
    ),
  },
  {
    label: "Joker: you watch",
    node: <JokerPopup view={jokerV([1, 2])} legal={legal({})} players={PLAYERS} send={send} serverNow={clock(4200)} autoFocus={false} />,
  },
  {
    label: "Nomination: you pick (calm countdown)",
    node: (
      <NominationPopup view={nomMine} legal={legal({ nominationTargets: [0, 1, 2, 3] })} players={PLAYERS} send={send} serverNow={clock(14000)} autoFocus={false} />
    ),
  },
  {
    label: "Nomination: you watch",
    node: <NominationPopup view={nomV} legal={legal({})} players={PLAYERS} send={send} serverNow={clock(14000)} autoFocus={false} />,
  },
];

export function PopupStates() {
  return (
    <div className="flex flex-wrap gap-6" data-testid="popup-states">
      {STATES.map((s) => (
        <figure key={s.label} className="flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
          <figcaption className="max-w-[300px]">{s.label}</figcaption>
          <div className="relative h-[300px] w-[300px] overflow-hidden rounded-[44px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624] [&_.ft-popup-in]:animate-none!">
            {s.node}
          </div>
        </figure>
      ))}
    </div>
  );
}
