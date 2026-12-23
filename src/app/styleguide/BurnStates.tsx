"use client";

import type { Card } from "@/engine/types";
import { standardConfig } from "@/engine/types";
import { TableCentre } from "@/components/table/TableCentre";
import { StealPill, type BurnCentre } from "@/components/table/moments/BurnOverlay";
import { tableSizes, type SizeTier } from "@/components/table/tableSizes";
import { TableSizesProvider } from "@/components/table/tableSizesContext";

/**
 * The burn moment (moments/burnMoment.ts) held still, phone and desktop: the pile as a fan with the
 * causing cards ringed and the cause tag under it, then the burn-away; a steal's two avatar pills.
 */
const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit }) as Card;

const POWER_PILE = [c("a", "4", "S"), c("b", "6", "D"), c("t", "10", "H")];
const FOUR_PILE = [c("a", "J", "S"), c("f1", "9", "C"), c("f2", "9", "D"), c("f3", "9", "H"), c("f4", "9", "S")];

const STATES: { label: string; pile: Card[]; burn: BurnCentre }[] = [
  {
    label: "Power burn (a ten)",
    pile: POWER_PILE,
    burn: { phase: "highlight", highlightIds: ["t"], tag: "10 burns", who: "You burned the pile", cause: "power", key: 1 },
  },
  {
    label: "Four of a kind, in turn",
    pile: FOUR_PILE,
    burn: { phase: "highlight", highlightIds: ["f1", "f2", "f3", "f4"], tag: "Four of a kind", who: "Mara burned the pile", cause: "fourKind", key: 1 },
  },
  {
    label: "Steal! (a steal)",
    pile: FOUR_PILE,
    burn: { phase: "highlight", highlightIds: ["f1", "f2", "f3", "f4"], tag: "Steal!", who: "Bill stole the turn", cause: "steal", key: 1 },
  },
  {
    label: "Burning away (last 600 ms)",
    pile: FOUR_PILE,
    burn: { phase: "burning", highlightIds: ["f1", "f2", "f3", "f4"], tag: "Steal!", who: "Bill stole the turn", cause: "steal", key: 1 },
  },
];

function Tier({ tier }: { tier: SizeTier }) {
  return (
    <TableSizesProvider value={tableSizes(tier)}>
      <div className="flex flex-wrap gap-6">
        {STATES.map((s) => (
          <figure key={s.label} className="flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
            <figcaption>{s.label}</figcaption>
            <div className="flex h-[300px] w-[320px] items-center justify-center overflow-hidden rounded-[44px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624] [&_.ft-moment]:animate-none! [&_.ft-burn-ring]:animate-none! [&_.ft-burn-away]:animate-none!">
              <TableCentre
                drawCount={12}
                pile={s.pile}
                burnedCount={4}
                burnFlash={false}
                direction={1}
                config={standardConfig()}
                burn={s.burn}
              />
            </div>
          </figure>
        ))}
        <figure className="flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
          <figcaption>A steal&apos;s pills: Stole the turn, Turn stolen</figcaption>
          <div className="flex h-[300px] w-[320px] items-center justify-around rounded-[44px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624]">
            {(["stealer", "victim"] as const).map((role) => (
              <span key={role} className="relative block size-[56px] rounded-full border-[3px] border-ft-ink bg-ft-cream">
                <StealPill role={role} />
              </span>
            ))}
          </div>
        </figure>
      </div>
    </TableSizesProvider>
  );
}

export function BurnStates() {
  return (
    <div className="flex flex-col gap-8" data-testid="burn-states">
      <div>
        <p className="mb-3 font-ft-body text-[14px] text-ft-text">Phone</p>
        <Tier tier="phone" />
      </div>
      <div>
        <p className="mb-3 font-ft-body text-[14px] text-ft-text">Desktop</p>
        <Tier tier="desktop" />
      </div>
    </div>
  );
}
