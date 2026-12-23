"use client";

import { STICKER_FONT } from "@/components/ui/stickerFont";
import { useEffect, useState } from "react";
import type { Card } from "@/engine/types";
import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import { PillButton } from "@/components/ui/PillButton";
import { drawLabel, reservesDrawSlot, showsDrawKey, slotKeyFor } from "@/lib/game/powerUpKeys";
import { useSendLatch } from "./popups/useSendLatch";
import { playLabel } from "./playLabel";
import type { SortMode } from "./handSort";
import { HandToolsButton } from "./HandToolsButton";
import { useTableSizes } from "./tableSizesContext";

// Pill classes come from tableSizes.ts. Phone: below 360px wide the pills lose some side padding
// so "Pick up" + "Play 10♦" fit between the Sort chip and the emote button without wrapping; while
// a steal / counter pill shows (up to three pills next to the emote button) they are tighter and
// may shrink, so everything fits at 320px wide without overlap. Desktop: 48px tall, a step larger.

/** Steal and counter windows last 3 seconds (the old prompts' `totalMs`). */
const WINDOW_MS = 3000;

/**
 * Slim countdown inside a steal / counter pill: drains left to right as the 3-second
 * window closes. Driven like the old prompts' CountdownBar (deadline against the
 * skew-corrected `serverNow`), ticking every 100ms in its own leaf. Remount it per window
 * (`key={deadline}`), so the first value comes from the state initialiser.
 */
function WindowCountdown({ deadline, serverNow }: { deadline: number; serverNow: () => number }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, deadline - serverNow()));
  useEffect(() => {
    const id = setInterval(() => setRemaining(Math.max(0, deadline - serverNow())), 100);
    return () => clearInterval(id);
  }, [deadline, serverNow]);
  const pct = Math.min(100, (remaining / WINDOW_MS) * 100);
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-4 bottom-[3px] h-1 overflow-hidden rounded-full bg-ft-ink/45"
    >
      <span className="absolute inset-y-0 left-0 rounded-full bg-ft-cream" style={{ width: `${pct}%` }} />
    </span>
  );
}

/**
 * The steal pill: names the cards you add, not the four the pile ends with (players read "×4" as
 * "you need four"). "Steal: play your 9", "…your 9s"; letter ranks take an apostrophe ("A's").
 */
export function stealLabel(rank: string, count: number): string {
  const plural = count > 1 ? (/^\d+$/.test(rank) ? `${rank}s` : `${rank}'s`) : rank;
  return `Steal: play your ${plural}`;
}

/** The drawn-card quick-play pill (DEV-1172): "Quick play: your 7". */
export function quickPlayLabel(rank: string, count: number): string {
  const plural = count > 1 ? (/^\d+$/.test(rank) ? `${rank}s` : `${rank}'s`) : rank;
  return `Quick play: your ${plural}`;
}

/** True while a steal or counter-eight pill applies to the viewer (StealPrompt / CounterEightPrompt conditions). */
export function windowPillShown(view: GameView, legal: LegalActions): boolean {
  const kind = view.phase === "turn" ? view.steal?.kind : undefined;
  return (
    ((kind === "fourKind" || kind === "drawn") && legal.stealCardIds.length > 0) ||
    (kind === "counterEight" && legal.counterEightCardIds.length > 0)
  );
}

/**
 * True when Pick up and Play share the centre: your turn, the pile can be picked up and some
 * card could be played. The Play slot is then reserved, so Pick up stays in one spot whether
 * or not a card is selected (DEV-516).
 */
export function reservesPlaySlot(view: GameView, legal: LegalActions, isMyTurn: boolean): boolean {
  return (
    view.phase === "turn" && isMyTurn && legal.canPickUp && (legal.playableCardIds.length > 0 || legal.allowAnyCard)
  );
}

/**
 * The steal / counter-eight pill with its countdown, or nothing. The only place these
 * payloads are built: the action bar and the cue strip at the top of an open sheet both
 * render this, so a press sends the same action from either.
 */
export function WindowPills({
  view,
  legal,
  serverNow,
  send,
  className,
}: {
  view: GameView;
  legal: LegalActions;
  serverNow: () => number;
  send: (action: Record<string, unknown>) => Promise<void>;
  className?: string;
}) {
  const sz = useTableSizes();
  const cls = className ?? sz.action.pillTight;
  const steal = view.steal;
  if (!steal || !windowPillShown(view, legal)) return null;
  if (steal.kind === "fourKind" || steal.kind === "drawn") {
    return (
      <PillButton
        variant="danger"
        size="sm"
        className={`relative ${cls}`}
        onClick={() => send({ type: "stealFourKind", cardIds: legal.stealCardIds })}
      >
        {steal.kind === "drawn"
          ? quickPlayLabel(steal.rank, legal.stealCardIds.length)
          : stealLabel(steal.rank, legal.stealCardIds.length)}
        <WindowCountdown key={steal.deadline} deadline={steal.deadline} serverNow={serverNow} />
      </PillButton>
    );
  }
  const counterN = legal.counterEightCardIds.length;
  return (
    <PillButton
      variant="danger"
      size="sm"
      className={`relative ${cls}`}
      onClick={() => send({ type: "counterEight", cardIds: legal.counterEightCardIds })}
    >
      Counter with 8{counterN > 1 ? ` ×${counterN}` : ""}
      <WindowCountdown key={steal.deadline} deadline={steal.deadline} serverNow={serverNow} />
    </PillButton>
  );
}

/**
 * The buttons directly above the hand row. Its height is fixed (44px) whether or not any
 * button applies, so the table never jumps between turns. Three columns (`1fr auto 1fr`):
 * the Hand key (or nothing) on the left, the action buttons in the centre, the emote picker
 * on the right, so the centre never moves when the Hand key appears. Visibility rules are
 * copied from `ActionButtons.tsx` (turn and swap blocks) and from `StealPrompt` /
 * `CounterEightPrompt` in `Overlays.tsx` (out-of-turn pills, same conditions and payloads).
 */
export function ActionBar({
  view,
  legal,
  isMyTurn,
  selectedCards,
  onPlay,
  onPickUp,
  serverNow,
  onLockSwap,
  myLockedSwap,
  send,
  sortMode,
  onSetSort,
  grouped,
  onSetGrouped,
  emotePicker,
  endExtra,
}: {
  view: GameView;
  legal: LegalActions;
  isMyTurn: boolean;
  /** The selected cards as drawn (selectable now), in selection order. */
  selectedCards: Card[];
  onPlay: () => void;
  onPickUp: () => void;
  serverNow: () => number;
  onLockSwap: () => void;
  myLockedSwap: boolean;
  send: (action: Record<string, unknown>) => Promise<void>;
  /** Set only while the hand holds enough cards for the hand tools (2+): shows the Hand key at the left. */
  sortMode: SortMode | null;
  onSetSort: (mode: SortMode) => void;
  /** Whether the hand is grouped by rank. */
  grouped: boolean;
  onSetGrouped: (on: boolean) => void;
  emotePicker?: React.ReactNode;
  /** A control just left of the emote key (the host's "Start anyway" on the desktop). */
  endExtra?: React.ReactNode;
}) {
  const { action } = useTableSizes();
  const hasSelection = selectedCards.length > 0;
  // A steal / counter window: the Hand key steps aside, the pills tighten and the secondary
  // label shortens to "Pick up", so the centre gets the whole width up to the emote button.
  const windowOpen = windowPillShown(view, legal);
  const pill = windowOpen ? action.pillTight : action.pill;
  const playSlot = reservesPlaySlot(view, legal, isMyTurn);
  // Journey Extra Draw: its blue key takes the slot Play would use (a drawn card may become playable,
  // and Play then appears in the same place), so Pick up never moves and the bar keeps its height.
  // A selection wins the slot: with a card picked, Play shows (on an Expert table Draw is legal too).
  const slotKey = slotKeyFor(view, legal, isMyTurn, hasSelection);
  const slot = playSlot || showsDrawKey(view, legal, isMyTurn) || reservesDrawSlot(view, legal, isMyTurn);
  const { pending: drawPending, run: runDraw } = useSendLatch();

  return (
    <div
      className={[
        `grid ${action.h} shrink-0 items-center gap-1.5 ${action.pad} max-[359px]:gap-1`,
        windowOpen
          ? "grid-cols-[0px_minmax(0,1fr)_auto]"
          : "grid-cols-[minmax(44px,1fr)_auto_minmax(0,1fr)]",
      ].join(" ")}
    >
      {/* The Hand key (sort and group, in a panel), the emote key's twin. */}
      <div className="flex min-w-0 items-center justify-start">
        {sortMode && !windowOpen && (
          <div data-tip-target="handTools">
            <HandToolsButton sortMode={sortMode} onSetSort={onSetSort} grouped={grouped} onSetGrouped={onSetGrouped} />
          </div>
        )}
      </div>

      <div className="flex min-w-0 items-center justify-center gap-2 max-[359px]:gap-1.5">
        {/* Turn phase (ActionButtons: PLAY / PICK UP PILE / Pick up pile instead). Pick up keeps one
            spot: when a card could be played (`playSlot`) the Play slot is reserved beside it, empty
            until a card is selected, so Play appears without moving Pick up. One colour per
            function in every state: Pick up is always gold, Play always teal. */}
        {view.phase === "turn" && (
          <>
            {legal.canPickUp && (
              <PillButton variant="primary" size="sm" className={pill} onClick={onPickUp}>
                {windowOpen || slot ? "Pick up" : "Pick up the pile"}
              </PillButton>
            )}
            {slot ? (
              <div
                data-play-slot
                className={`flex flex-none items-center justify-start ${windowOpen ? action.playSlotTight : action.playSlot}`}
              >
                {slotKey === "draw" && (
                  <PillButton
                    variant="blue"
                    size="sm"
                    className={`${pill} w-max min-w-full`}
                    disabled={drawPending}
                    onClick={() => void runDraw(() => send({ type: "extraDraw" }))}
                  >
                    {drawLabel(view)}
                  </PillButton>
                )}
                {slotKey === "play" && (
                  <PillButton variant="go" size="sm" className={`${pill} w-max min-w-full`} onClick={onPlay}>
                    {playLabel(selectedCards)}
                  </PillButton>
                )}
              </div>
            ) : (
              hasSelection &&
              isMyTurn && (
                <PillButton variant="go" size="sm" className={pill} onClick={onPlay}>
                  {playLabel(selectedCards)}
                </PillButton>
              )
            )}
          </>
        )}

        {/* Out-of-turn pills (StealPrompt / CounterEightPrompt), each with the window's countdown. */}
        <WindowPills view={view} legal={legal} serverNow={serverNow} send={send} className={pill} />

        {/* Swap phase: one button that never moves or changes colour. A swap happens on the
            second card tap (hand + face-up, either order), so there is no Swap button. */}
        {view.phase === "swap" && !myLockedSwap && (
          <PillButton variant="primary" size="sm" className={pill} onClick={onLockSwap}>
            Done swapping
          </PillButton>
        )}
        {view.phase === "swap" && myLockedSwap && (
          <span className={`-rotate-2 whitespace-nowrap rounded-[7px] border-[2.5px] border-ft-ink bg-ft-teal px-2 py-0.5 ${STICKER_FONT} ${action.lock} leading-tight text-ft-ink shadow-[2px_2px_0_#1a1340]`}>
            Locked in
          </span>
        )}
      </div>

      {/* Emote picker at the right end; its panel opens upward (no transformed ancestor). */}
      <div className="flex min-w-0 items-center justify-end gap-2.5">
        {endExtra}
        {emotePicker && <div data-tip-target="emote" className="relative flex-none">{emotePicker}</div>}
      </div>
    </div>
  );
}
