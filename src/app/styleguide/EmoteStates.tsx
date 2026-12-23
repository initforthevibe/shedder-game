"use client";

import { EmoteButton } from "@/components/table/EmoteButton";
import { FeltSeatReaction, SeatAvatar, ShitheadBalloon } from "@/components/table/parts";

/**
 * The round emote button closed and open (the panel is held open here; a tap outside closes
 * it like on the table), and a seat with a reaction bubble and one with the SHITHEAD! balloon.
 * Bubbles are held (no pop or fade) so they can be checked.
 */
const noop = () => {};

function Seat({ label, below = false, children }: { label: string; below?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col items-center gap-1 px-11 font-ft-body text-[14px] text-ft-text ${below ? "pb-[150px]" : "pt-[150px]"}`}>
      {below && <span>{label}</span>}
      <span className="relative flex">{children}</span>
      {!below && <span>{label}</span>}
    </div>
  );
}

export function EmoteStates() {
  return (
    <div className="flex flex-col gap-8" data-testid="emote-states">
      <div className="flex flex-col items-start gap-8">
        <div className="flex flex-col items-start gap-1 font-ft-body text-[14px] text-ft-text">
          <span>Closed</span>
          <EmoteButton onPick={noop} />
        </div>
        <div className="flex w-full flex-col items-end gap-1 pr-2 pt-[250px] font-ft-body text-[14px] text-ft-text">
          <span>Open (panel aligned right)</span>
          <EmoteButton onPick={noop} defaultOpen />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-10">
        <Seat label="Emote bubble">
          <FeltSeatReaction hold reaction={{ url: "/emotes/laughing.jpg", key: 1 }} />
          <SeatAvatar value="shithead" active={false} />
        </Seat>
        <Seat label="Bubble beside (top seat)">
          <FeltSeatReaction hold placement="side" reaction={{ url: "/emotes/crying.jpg", key: 2 }} />
          <SeatAvatar value="shithead" active={false} />
        </Seat>
        <Seat label="SHITHEAD! balloon">
          <ShitheadBalloon hold announceKey={1} />
          <SeatAvatar value="shithead" active />
        </Seat>
      </div>
    </div>
  );
}
