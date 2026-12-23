/**
 * Small line icons for the setup sections (table level, ruleset, turn timer): ink strokes on the
 * cream card, 20px, decorative (the section's text names it).
 */
const SVG = {
  viewBox: "0 0 24 24",
  width: 20,
  height: 20,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  className: "flex-none",
};

/** Table level: a gauge from easy to hard. */
export function LevelIcon() {
  return (
    <svg {...SVG}>
      <path d="M4 17a8 8 0 1 1 16 0" />
      <path d="M12 17l4.5-5" />
      <circle cx="12" cy="17" r="1.4" fill="currentColor" />
    </svg>
  );
}

/** Opponents (practice): two heads, one behind the other. */
export function OpponentsIcon() {
  return (
    <svg {...SVG}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M15.5 5.2a3.2 3.2 0 0 1 0 6" />
      <path d="M17.5 13.6a5.5 5.5 0 0 1 3 5.4" />
    </svg>
  );
}

/** Ruleset: two cards, one tilted behind the other. */
export function RulesetIcon() {
  return (
    <svg {...SVG}>
      <rect x="3.5" y="5" width="10" height="14" rx="2" transform="rotate(-10 8.5 12)" />
      <rect x="10" y="4" width="10" height="14" rx="2" />
      <path d="M15 9.5l1.2 1.6L15 12.7l-1.2-1.6z" fill="currentColor" />
    </svg>
  );
}

/** Turn timer: a stopwatch. */
export function TimerIcon() {
  return (
    <svg {...SVG}>
      <circle cx="12" cy="13.5" r="7" />
      <path d="M12 13.5V10" />
      <path d="M10 3.5h4" />
      <path d="M18.5 7l1.3-1.3" />
    </svg>
  );
}

/** House rules: a little house. */
export function HouseRulesIcon() {
  return (
    <svg {...SVG}>
      <path d="M4 11.5L12 4.5l8 7" />
      <path d="M6.5 10v9.5h11V10" />
      <path d="M10.5 19.5v-5h3v5" />
    </svg>
  );
}
