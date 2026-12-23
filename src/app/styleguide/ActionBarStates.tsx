"use client";

import type { Card } from "@/engine/types";
import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import { EmoteButton } from "@/components/table/EmoteButton";
import { ActionBar } from "@/components/table/ActionBar";
import { StatusStrip } from "@/components/table/StatusStrip";
import { TableSizesProvider } from "@/components/table/tableSizesContext";
import { reservedLowerHeight, tableSizes, type SizeTier } from "@/components/table/tableSizes";

/**
 * The real phone-table ActionBar with mocked props, one row per state that is hard to reach
 * by playing (a counter-eight window on your own turn, a steal out of turn). The ActionBar
 * reads only `view.phase` and `view.steal`, so the view is a partial cast. The clock is
 * frozen half-way through each 3-second window, so server and client render the same.
 */
const NOW = 1_000_000;
const serverNow = () => NOW;
const noop = () => {};
const send = async () => {};

const legal = (over: Partial<LegalActions>): LegalActions => ({
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false, ...over,
});
const view = (over: Partial<GameView>) => ({ phase: "turn", steal: null, ...over }) as unknown as GameView;
const ten: Card = { id: "sg-10d", rank: "10", suit: "D" };
const seven: Card = { id: "sg-7c", rank: "7", suit: "C" };

type Row = {
  name: string;
  view: GameView;
  legal: LegalActions;
  isMyTurn: boolean;
  selectedCards?: Card[];
  /** The Group chip shows as on. */
  grouped?: boolean;
};

const ROWS: Row[] = [
  {
    name: "Your turn: selection + pick up",
    view: view({}),
    legal: legal({ canPickUp: true, playableCardIds: [ten.id] }),
    isMyTurn: true,
    selectedCards: [ten],
  },
  {
    name: "Your turn: pick up, a card could be played (Play's slot is reserved, Pick up stays put)",
    view: view({}),
    legal: legal({ canPickUp: true, playableCardIds: [ten.id] }),
    isMyTurn: true,
  },
  {
    name: "Your turn: nothing playable (Pick up the pile alone, no Play can appear)",
    view: view({}),
    legal: legal({ canPickUp: true }),
    isMyTurn: true,
  },
  {
    name: "Your turn: nothing playable, you hold Extra Draws (Draw (2) in Play's slot, Pick up unchanged)",
    view: view({ myPowerUps: { blockers: 0, draws: 2 } }),
    legal: legal({ canPickUp: true, canExtraDraw: true }),
    isMyTurn: true,
  },
  {
    name: "Your turn: nothing playable, Extra Draws spent (empty reserved slot, Pick up stays where it was)",
    view: view({ myPowerUps: { blockers: 0, draws: 0 } }),
    legal: legal({ canPickUp: true }),
    isMyTurn: true,
  },
  {
    name: "Swap phase (one fixed button; swaps happen on the second card tap)",
    view: view({ phase: "swap" }),
    legal: legal({ canSwap: true, canLockSwap: true }),
    isMyTurn: false,
  },
  {
    name: "Out of turn: steal",
    view: view({ steal: { kind: "fourKind", deadline: NOW + 1500, rank: "K", need: 1 } }),
    legal: legal({ stealCardIds: ["sg-ks"] }),
    isMyTurn: false,
  },
  {
    name: "Out of turn: quick play the card you drew (DEV-1172)",
    view: view({ steal: { kind: "drawn", deadline: NOW + 1500, rank: "7", seat: 0, cardIds: ["sg-7d"] } }),
    legal: legal({ stealCardIds: ["sg-7d"] }),
    isMyTurn: false,
  },
  {
    name: "Your turn: pick up + counter",
    view: view({ steal: { kind: "counterEight", deadline: NOW + 1500, actor: 1 } }),
    legal: legal({ canPickUp: true, playableCardIds: [seven.id], counterEightCardIds: ["sg-8h"] }),
    isMyTurn: true,
  },
  {
    name: "Your turn: selection + pick up + counter",
    view: view({ steal: { kind: "counterEight", deadline: NOW + 1500, actor: 1 } }),
    legal: legal({ canPickUp: true, playableCardIds: [seven.id], counterEightCardIds: ["sg-8h"] }),
    isMyTurn: true,
    selectedCards: [seven],
    grouped: true,
  },
];

export function ActionBarStates() {
  return (
    <div className="-mx-4 flex flex-col gap-4" data-testid="action-bar-states">
      {ROWS.map((r) => (
        <div key={r.name}>
          <p className="mb-1 px-4 font-ft-body text-[14px] text-ft-text">{r.name}</p>
          <div className="border-y-2 border-dashed border-white/15 bg-ft-felt" data-row={r.name}>
            <ActionBar
              view={r.view}
              legal={r.legal}
              isMyTurn={r.isMyTurn}
              selectedCards={r.selectedCards ?? []}
              onPlay={noop}
              onPickUp={noop}
              serverNow={serverNow}
              onLockSwap={noop}
              myLockedSwap={false}
              send={send}
              sortMode="deal"
              onSetSort={noop}
              grouped={r.grouped ?? false}
              onSetGrouped={noop}
              emotePicker={<EmoteButton onPick={noop} align="right" />}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The lower panel at its reserved height (DEV-563): the same status line and action bar with a
 * hand (a stand-in block for the hand row) and with an empty hand. The dashed outline is the
 * panel; its height, and the keys' offset from its top, are identical in both.
 */
function LowerPanel({ tier, hand }: { tier: SizeTier; hand: boolean }) {
  const sizes = tableSizes(tier);
  const h = reservedLowerHeight(sizes, { controls: true, tall: false, jump: false });
  return (
    <TableSizesProvider value={sizes}>
      <div
        data-lower-panel={`${tier}-${hand ? "hand" : "empty"}`}
        style={{ height: `${h}px` }}
        className="flex shrink-0 flex-col border-2 border-dashed border-white/25 bg-ft-felt pb-3"
      >
        <StatusStrip text="Your turn" othersPlaying={false} />
        <ActionBar
          view={view({})}
          legal={legal({ canPickUp: true, playableCardIds: [ten.id] })}
          isMyTurn
          selectedCards={[ten]}
          onPlay={noop}
          onPickUp={noop}
          serverNow={serverNow}
          onLockSwap={noop}
          myLockedSwap={false}
          send={send}
          sortMode={null}
          onSetSort={noop}
          grouped={false}
          onSetGrouped={noop}
          emotePicker={<EmoteButton onPick={noop} align="right" />}
        />
        {hand && (
          <div className="mx-3 mt-0.5 flex-1 rounded-lg border-2 border-dashed border-ft-cream/40 text-center font-ft-body text-[13px] text-ft-text">
            hand row
          </div>
        )}
      </div>
    </TableSizesProvider>
  );
}

export function LowerPanelStates() {
  return (
    <div className="flex flex-col gap-4" data-testid="lower-panel-states">
      {(["phone", "desktop"] as const).map((tier) => (
        <div key={tier} className={tier === "phone" ? "max-w-[375px]" : "max-w-[760px]"}>
          <p className="mb-1 font-ft-body text-[14px] text-ft-text">{tier}: with a hand, then with an empty hand</p>
          <div className="flex flex-col gap-2">
            <LowerPanel tier={tier} hand />
            <LowerPanel tier={tier} hand={false} />
          </div>
        </div>
      ))}
    </div>
  );
}
