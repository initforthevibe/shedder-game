"use client";

import { EMOTES, emoteUrl, type EmoteKey } from "@/lib/chat/emotes";

/**
 * The grid of emote thumbnails, shared by the round emote key's pop-up panel (`EmoteButton`)
 * and the chat's Emotes panel (`FeltChatFeed`). Plain buttons in a labelled group; each shows
 * the emote's first image and carries its label for screen readers and as a tooltip.
 */
export function EmoteGrid({
  onPick,
  className = "",
  columns = 4,
  fixedTiles = false,
}: {
  onPick: (key: EmoteKey) => void;
  className?: string;
  /** 4 in the small pop-up panel; the chat panel uses 5 for its wider column. */
  columns?: 4 | 5;
  /** 52px tiles (the pop-up panel sizes itself to them); otherwise tiles fill their column. */
  fixedTiles?: boolean;
}) {
  return (
    <div role="group" aria-label="Emotes" className={`grid gap-1.5 ${columns === 5 ? "grid-cols-5" : "grid-cols-4"} ${className}`}>
      {EMOTES.map((e) => (
        <button
          key={e.key}
          type="button"
          title={e.label}
          aria-label={e.label}
          onClick={() => onPick(e.key)}
          className={`${fixedTiles ? "size-[52px]" : "aspect-square w-full"} overflow-hidden rounded-xl border-[2.5px] border-ft-ink bg-ft-ink focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-ft-gold`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={emoteUrl(e.key, 0)} alt="" className="size-full object-cover object-[50%_25%]" />
        </button>
      ))}
    </div>
  );
}
