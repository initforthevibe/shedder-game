/**
 * The "?" over a mystery character's picture (owner request 2026-11-20). Put it inside a frame that
 * has the `ft-mystery` class (globals.css: blur, darken, shimmer). Drawn as an SVG that fills the
 * frame, so it scales with every size and never changes a layout. Decorative: the frame's image
 * carries the neutral alt text.
 */
export function MysteryMark() {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className="pointer-events-none absolute inset-0 h-full w-full">
      <text
        x="20"
        y="28.5"
        textAnchor="middle"
        fontSize="26"
        fill="#fff3b0"
        stroke="#1a1340"
        strokeWidth="3.2"
        paintOrder="stroke"
        strokeLinejoin="round"
        style={{ fontFamily: "var(--font-ft-display), sans-serif" }}
      >
        ?
      </text>
    </svg>
  );
}
