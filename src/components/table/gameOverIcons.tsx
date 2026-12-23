/**
 * Line icons for the game-over keys (owner request 2026-12-04): Play again is a circular arrow, Quit
 * an arrow going into a door, Home a house. Same stroke recipe as the setup icons
 * (`src/components/play/setupIcons.tsx`), drawn in the key's text colour; decorative, because the
 * key's label already names the action.
 */
const SVG = {
  viewBox: "0 0 24 24",
  width: 22,
  height: 22,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  className: "flex-none",
};

/** Play again: an arrow running round in a circle. */
export function PlayAgainIcon() {
  return (
    <svg {...SVG}>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4.5v4.2h-4.2" />
    </svg>
  );
}

/** Quit: an arrow going into an open door. */
export function QuitIcon() {
  return (
    <svg {...SVG}>
      <path d="M13.5 4H18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4.5" />
      <path d="M3.5 12H14" />
      <path d="M10.5 8.5 14 12l-3.5 3.5" />
    </svg>
  );
}

/** Home: a house with a door. */
export function HomeIcon() {
  return (
    <svg {...SVG}>
      <path d="M3.5 11.2 12 4l8.5 7.2" />
      <path d="M6 9.4V20h12V9.4" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}
