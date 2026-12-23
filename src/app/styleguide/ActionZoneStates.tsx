"use client";

import { PlayingCard } from "@/components/ui/PlayingCard";

/**
 * The action zone cue (DEV-669): the same hand row in three states. On your turn the zone you must
 * act on glows in the avatar ring's gold (a steady edge, a start pulse, then a slow breath; the
 * pulse and breath stop under reduced motion); while another seat is on turn your cards dim a little.
 */
const CARDS = [
  "4♥",
  "9♠",
  "K♦",
  "A♣",
] as const;

function Row({ className }: { className: string }) {
  return (
    <div className={`flex gap-1.5 p-1 ${className}`}>
      {CARDS.map((c) => (
        <PlayingCard key={c} card={c} size="hand" />
      ))}
    </div>
  );
}

export function ActionZoneStates() {
  const cells: { label: string; className: string }[] = [
    { label: "Your turn, table cards: four corner brackets, a start pulse, then a slow breath", className: "ft-zone-brackets relative m-3" },
    { label: "Your turn, hand in landscape (no module): the zone glows", className: "ft-zone-cue" },
    { label: "Waiting: cards dim about 15%", className: "ft-zone-dim" },
    { label: "No cue (swap, tax, out, pop-up)", className: "" },
  ];
  return (
    <div className="flex flex-wrap gap-6">
      {cells.map((c) => (
        <div key={c.label} className="flex flex-col items-center gap-3 font-ft-body text-[13px] text-ft-text">
          <div className="rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt p-5">
            <Row className={c.className} />
          </div>
          <span>{c.label}</span>
        </div>
      ))}
    </div>
  );
}
