"use client";

import { useTableSizes } from "./tableSizesContext";

/**
 * One line between the table and the hand (spec 6). Announced politely, truncated with an
 * ellipsis. A small teal dot shows while someone else is playing. `aside` is an optional
 * control at the right end, after a gap (the host's "Start anyway" pill in the swap phase,
 * 44px tall). `tall` reserves the 44px height whether or not `aside` shows, so the layout
 * does not jump when it appears. `end` sits at the right end (the emote picker for a seated
 * player who is out, when the action bar is gone); the strip is then 44px tall and the text
 * stays centred, clear of it. `overlay` is a control drawn over the whole strip (the stack
 * chooser): the text goes transparent (opacity 0, so it stays announced and takes no taps) so the strip keeps its height.
 */
export function StatusStrip({
  text,
  othersPlaying,
  aside,
  tall = false,
  end,
  overlay,
  wrap = false,
}: {
  text: string;
  othersPlaying: boolean;
  aside?: React.ReactNode;
  tall?: boolean;
  end?: React.ReactNode;
  overlay?: React.ReactNode;
  /** Let a long sentence run over two lines instead of an ellipsis (the stupid tax; give it `tall`). */
  wrap?: boolean;
}) {
  const { status } = useTableSizes();
  return (
    <div
      className={[
        "relative flex shrink-0 items-center justify-center gap-3",
        end ? `${status.hEnd} px-[60px]` : tall ? `${status.hTall} pl-4 pr-3` : `${status.h} px-4`,
      ].join(" ")}
    >
      <p
        role="status"
        aria-live="polite"
        className={`flex min-w-0 flex-1 items-center justify-center gap-2 ${status.text} font-bold text-ft-text/85 ${overlay ? "pointer-events-none opacity-0" : ""}`}
      >
        {othersPlaying && <span aria-hidden className="size-2 flex-none rounded-full bg-ft-teal" />}
        <span className={wrap ? "line-clamp-2 text-center leading-[1.2]" : "truncate"}>{text}</span>
      </p>
      {aside && <div className="flex flex-none items-center">{aside}</div>}
      {overlay && <div className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center">{overlay}</div>}
      {end && <div className={`absolute right-3 top-0 flex ${status.hEnd} items-center`}>{end}</div>}
    </div>
  );
}
