/*
 * The felt buttons are keys. The look is one set of unlayered classes in `globals.css` (search
 * "Pressable keys"); this file documents the numbers and keeps them testable.
 *
 * - rest:   a side `depth` px tall under the face, in the outline colour, ink (--press-side; the same for every
 *           face's bg-ft-* class), wrapped in a 3px ink outline; no transform.
 * - hover:  (mouse only) side `round(depth / 2)`, translateY(depth - hover side). The key sinks into its side, so
 *           the side's lower edge stays where it was.
 * - active: side none, translateY(depth). "On" toggles rest here. Disabled buttons do not: they rest raised (as at rest), muted, and never move.
 * Only transform and box-shadow change; the layout box never does.
 */
export const PRESS = {
  /** Shadow depth in px: large pills and the SLAP button, the default, small chips and round table buttons. */
  depth: { lg: 6, md: 5, sm: 3 },
  /** The share of the depth left as shadow on hover. */
  hoverFraction: 0.5,
} as const;

export type PressSize = keyof typeof PRESS.depth;

export interface PressOffsets {
  /** Shadow height at rest, on hover and pressed. */
  shadow: { rest: number; hover: number; active: number };
  /** How far the key has moved down at rest, on hover and pressed. */
  translate: { rest: number; hover: number; active: number };
}

export function pressOffsets(depth: number): PressOffsets {
  const hoverShadow = Math.round(depth * PRESS.hoverFraction);
  return {
    shadow: { rest: depth, hover: hoverShadow, active: 0 },
    translate: { rest: 0, hover: depth - hoverShadow, active: depth },
  };
}

/** The classes a key wears: `ft-press` plus its depth class. */
export const PRESS_CLASS: Record<PressSize, string> = {
  lg: "ft-press ft-press-lg",
  md: "ft-press ft-press-md",
  sm: "ft-press ft-press-sm",
};
