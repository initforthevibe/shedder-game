"use client";

/** The crown's own darker golds: its outline and its hard shadow (no ink, so it stays legible small). */
const CROWN_EDGE = "#a86b00";
const CROWN_SHADOW = "#7a4d00";

/**
 * The winner's crown: a flat gold sticker crown with a dark-gold outline and a dark-gold hard
 * shadow (owner's choice 2026-11-15: an ink outline turned the small sizes into a dark blob), one
 * bold silhouette with round points and a band line, no tiny details, tilted a little. It sits on
 * top of the avatar ring. Put it inside the avatar's box (the `ShitheadRibbon` wrapper, which is
 * exactly the avatar): it is sized and placed in percent of that box, so it scales with every size
 * tier, and it is absolutely positioned, so it never moves the seat's layout. It sits above the
 * Shithead ribbon when both show (last round's shithead won this one). Pops in once.
 *
 * Screen readers already hear "1st" in the seat's label, so the crown is decoration.
 */
export function WinnerCrown({ show }: { show: boolean }) {
  if (!show) return null;
  const edge = { vectorEffect: "non-scaling-stroke" as const, stroke: CROWN_EDGE, strokeWidth: 2.5 };
  return (
    <span
      aria-hidden
      data-winner-crown
      className="pointer-events-none absolute left-1/2 top-[-34%] z-[2] block w-[60%] -translate-x-1/2 -rotate-[10deg]"
    >
      <svg
        viewBox="-2 0 68 48"
        className="ft-popup-in block w-full overflow-visible"
        style={{ filter: `drop-shadow(1.5px 1.5px 0 ${CROWN_SHADOW})` }}
      >
        <path d="M8 44 L4 13 L19 25 L32 5 L45 25 L60 13 L56 44 Z" {...edge} strokeLinejoin="round" className="fill-ft-gold" />
        <path d="M8 36 L56 36" {...edge} strokeLinecap="round" fill="none" />
        {[
          [4, 13, 5],
          [32, 5, 5.5],
          [60, 13, 5],
        ].map(([cx, cy, r]) => (
          <circle key={cx} cx={cx} cy={cy} r={r} {...edge} className="fill-ft-gold" />
        ))}
      </svg>
    </span>
  );
}
