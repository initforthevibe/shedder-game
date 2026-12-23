import type { RailReaction } from "@/lib/rail/reactions";
import { RailReactionStrip } from "./RailReactionStrip";
import { WatchersChip } from "./WatchersChip";

/**
 * The rail's two small things over the felt: the "N watching" chip (top left, players only) and the
 * reaction strip (top centre). A layer that fills the table area, takes no taps and renders nothing
 * when there is nothing to show.
 */
export function RailOverlay({ watchers = 0, reactions = [] }: { watchers?: number; reactions?: readonly RailReaction[] }) {
  if (watchers <= 0 && reactions.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <WatchersChip count={watchers} />
      </div>
      <RailReactionStrip reactions={reactions} />
      <div className="min-w-0 flex-1" aria-hidden />
    </div>
  );
}
