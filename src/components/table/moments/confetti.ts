/** How long the winner's confetti (or the still "Winner!" sticker) stays, in ms. */
export const CONFETTI_MS = 1500;

/**
 * True only on the render where YOU became the first player out of a game: the previous
 * finished list was empty, the current one starts with you. A reload after winning, a round
 * change (the list goes from full to empty) and every later finisher all give false.
 */
export function wonNow(input: {
  prevFinished: readonly string[];
  finished: readonly string[];
  myId: string | null;
}): boolean {
  const { prevFinished, finished, myId } = input;
  return myId !== null && prevFinished.length === 0 && finished[0] === myId;
}

export type ConfettiPiece = {
  /** Horizontal start, percent of the screen width. */
  left: number;
  /** Start delay in seconds. */
  delay: number;
  /** Fall time in seconds (delay + duration stays under CONFETTI_MS). */
  duration: number;
  /** Spin during the fall, in degrees. */
  rotate: number;
  color: string;
  shape: "rect" | "dot";
};

/** The felt palette: gold, red, teal, pink, blue, cream. */
export const CONFETTI_COLORS = ["#f9c22e", "#dc3428", "#2fc4b2", "#ff8fc0", "#466ee0", "#f6eed6"] as const;

const COUNT = 48;

/**
 * Fixed data, so every render (and every device) draws the same burst: positions follow the
 * golden-ratio spread, the rest cycle through small integer patterns. No randomness.
 */
export const CONFETTI_PIECES: readonly ConfettiPiece[] = Array.from({ length: COUNT }, (_, i) => ({
  left: Math.round((((i * 0.618034) % 1) * 96 + 2) * 10) / 10,
  delay: ((i * 7) % 10) * 0.035,
  duration: 1 + ((i * 5) % 4) * 0.04,
  rotate: (i % 2 === 0 ? 1 : -1) * (360 + ((i * 53) % 360)),
  color: CONFETTI_COLORS[(i * 5 + 1) % CONFETTI_COLORS.length],
  shape: i % 3 === 0 ? ("dot" as const) : ("rect" as const),
}));
