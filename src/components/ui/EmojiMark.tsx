/**
 * An emoji in its own flex-none span with an emoji font, so it is never a blank box in Lilita One.
 * Decorative (aria-hidden): the text beside it carries the meaning. Shared by the moment stickers
 * and the seats' Skipped pill.
 */
export function EmojiMark({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="flex-none text-[0.85em] leading-none [font-family:'Apple_Color_Emoji','Segoe_UI_Emoji','Noto_Color_Emoji',sans-serif]"
    >
      {children}
    </span>
  );
}
