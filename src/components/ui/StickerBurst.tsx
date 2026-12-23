import { STICKER_FONT } from "./stickerFont";

/** Spikes and radii of the burst, in a 120 x 120 box centred on (60, 60). */
const SPIKES = 14;
const OUTER = 52;
const INNER = 42;

/** The burst outline: alternating outer and inner points, starting straight up. */
const POINTS = Array.from({ length: SPIKES * 2 }, (_, i) => {
  const r = i % 2 === 0 ? OUTER : INNER;
  const a = (Math.PI * i) / SPIKES - Math.PI / 2;
  return `${(60 + r * Math.cos(a)).toFixed(2)},${(60 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

/** Stroke widths: the fill's own round stroke softens the points; the ink one shows 3 units around it. */
const FILL_STROKE = 10;
const INK_STROKE = FILL_STROKE + 6;

/**
 * A starburst sticker with rounded points and an ink outline, drawn in SVG (the CSS `.ft-burst`
 * clips a polygon, which cannot round its points). Three passes of one polygon: an ink copy offset
 * down-right (the hard shadow), a wide ink stroke (the outline) and the fill with a narrower round
 * stroke in its own colour (the rounded points). Absolutely positioned: place it in a relative
 * parent and size it with `className` (default 118px). Decoration: `label` is what screen readers hear.
 */
export function StickerBurst({
  children,
  label,
  fill = "#dc3428",
  textClass = "text-white",
  className,
}: {
  children: React.ReactNode;
  label: string;
  fill?: string;
  /** The label colour; white on the default red, ink on a light fill. */
  textClass?: string;
  className?: string;
}) {
  return (
    <div role="img" aria-label={label} className={`absolute grid size-[118px] place-items-center ${className ?? ""}`}>
      <svg viewBox="-12 -12 146 146" className="absolute inset-[-10%] size-[120%] overflow-visible" aria-hidden="true">
        <polygon points={POINTS} transform="translate(3.5 4.5)" fill="#1a1340" stroke="#1a1340" strokeWidth={INK_STROKE} strokeLinejoin="round" />
        <polygon points={POINTS} fill="#1a1340" stroke="#1a1340" strokeWidth={INK_STROKE} strokeLinejoin="round" />
        <polygon points={POINTS} fill={fill} stroke={fill} strokeWidth={FILL_STROKE} strokeLinejoin="round" />
      </svg>
      <span aria-hidden="true" className={`relative text-center text-[18px] leading-none ${textClass} ${STICKER_FONT}`}>
        {children}
      </span>
    </div>
  );
}
