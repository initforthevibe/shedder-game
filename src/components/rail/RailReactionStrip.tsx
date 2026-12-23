import { avatarUrl } from "@/lib/avatars";
import type { RailReaction } from "@/lib/rail/reactions";

/**
 * The rail reaction strip (spec 2.5): the last three emotes sent on the rail chat, each with the
 * sender's small picture, for three seconds. It is NOT a seat bubble: a spectator never appears to
 * sit at the table, so the strip stands apart from the seats. Decoration only (the chat feed has the
 * same emotes, with labels), so it is hidden from screen readers and takes no taps.
 */
export function RailReactionStrip({ reactions }: { reactions: readonly RailReaction[] }) {
  if (reactions.length === 0) return null;
  return (
    <ul aria-hidden data-rail-reactions className="pointer-events-none m-0 flex list-none items-end gap-1.5 p-0">
      {reactions.map((r) => {
        const picture = avatarUrl(r.avatar);
        return (
          <li key={r.id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.url} alt="" className="size-11 rounded-xl border-[3px] border-ft-ink bg-ft-ink object-cover object-[50%_25%] shadow-[0_3px_0_#0d0624]" />
            {picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={picture} alt="" className="absolute -bottom-1.5 -left-1.5 size-[22px] rounded-full border-2 border-ft-ink bg-ft-cream object-cover" />
            ) : (
              <span className="absolute -bottom-1.5 -left-1.5 grid size-[22px] place-items-center rounded-full border-2 border-ft-ink bg-ft-gold text-[11px] leading-none text-ft-ink">
                {r.avatar || "♠"}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
