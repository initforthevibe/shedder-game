"use client";

import { EmptyHand, HandModule } from "@/components/table/HandModule";
import { PlayingCard } from "@/components/ui/PlayingCard";

/**
 * The hand module (hand module): the rounded, muted panel under the table that holds the action bar
 * and your hand. Quieter than the table; its border turns gold on your turn when the hand is where
 * you act, and your cards dim a little while another seat plays. An empty hand leaves a dashed hint
 * and the same height. (The action bar here is a stand-in row; the real one is under "Table action bar states".)
 */
const CARDS = ["10♥", "10♦", "K♥"] as const;

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex w-[402px] max-w-full flex-col gap-2 font-ft-body text-[13px] text-ft-text">
      <div className="flex h-[172px] flex-col rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt pb-3 pt-3">{children}</div>
      <span>{label}</span>
    </div>
  );
}

const Keys = ({ children }: { children?: React.ReactNode }) => (
  <div className="flex h-11 items-center justify-center px-5 font-ft-display text-[15px] text-ft-text/60">{children ?? "action bar"}</div>
);

export function HandModuleStates() {
  return (
    <div className="flex flex-wrap gap-6">
      <Frame label="Your turn: the border turns gold and glows (start pulse, then a slow breath; static under reduced motion)">
        <HandModule cue>
          <Keys />
          <div className="flex justify-center gap-1.5 pt-5">{CARDS.map((c) => <PlayingCard key={c} card={c} size="hand" />)}</div>
        </HandModule>
      </Frame>
      <Frame label="Waiting: ink border, cards dimmed about 15%">
        <HandModule>
          <Keys />
          <div className="ft-zone-dim flex justify-center gap-1.5 pt-5">{CARDS.map((c) => <PlayingCard key={c} card={c} size="hand" />)}</div>
        </HandModule>
      </Frame>
      <Frame label="Hand empty, table cards face up: the module stays, with a quiet hint (the gold cue moves to the table cards)">
        <HandModule>
          <Keys />
          <EmptyHand zone="faceUp" />
        </HandModule>
      </Frame>
      <Frame label="Hand empty, only face-down cards left">
        <HandModule>
          <Keys />
          <EmptyHand zone="hole" />
        </HandModule>
      </Frame>
    </div>
  );
}
