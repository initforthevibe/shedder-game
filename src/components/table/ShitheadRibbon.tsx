"use client";

import { useId } from "react";
import { ribbonGeometry } from "./ribbonGeometry";

const G = ribbonGeometry();
/** Where both SVGs sit over the avatar box: computed % (the inline-style exception for computed sizes). */
const BOX: React.CSSProperties = { left: `${G.box.left}%`, top: `${G.box.top}%`, width: `${G.box.width}%`, height: `${G.box.height}%` };
/** Text size in avatar units (the SVG scales with the avatar, so this does too). */
const FONT = 22;

/**
 * The "Shithead" ribbon of last round's shithead (and of the stupid-tax shithead): a red band
 * curved along the top of the avatar ring, centred, with a darker folded tail at each end tucked
 * behind the ring. Wraps the avatar (`children`): the tails are drawn under it, the band over it.
 * It is drawn in the avatar's own units (ribbonGeometry.ts), so it scales with the avatar in every
 * size tier, and it is absolutely positioned, so it never changes the seat's layout. No animation.
 *
 * Screen readers hear "Shithead" once (the visible text is decoration).
 */
export function ShitheadRibbon({ show, children }: { show: boolean; children: React.ReactNode }) {
  const id = useId();
  const pathId = `${id}-ribbon-line`;
  // One fixed structure: the SVGs come and go around `children`, which keeps its place (index 1),
  // so flipping `show` never remounts the avatar.
  return (
    <span className={show ? "relative isolate block" : "relative block"} data-shithead-ribbon={show || undefined}>
      {show ? (
        <svg
          aria-hidden
          viewBox={G.viewBox}
          style={BOX}
          className="pointer-events-none absolute -z-[1] overflow-visible [filter:drop-shadow(2px_2px_0_#1a1340)]"
        >
          {G.tails.map((d, i) => (
            <path key={i} d={d} vectorEffect="non-scaling-stroke" strokeWidth={3} strokeLinejoin="round" className="fill-[#9b2219] stroke-ft-ink" />
          ))}
        </svg>
      ) : null}
      {children}
      {show ? (
        <svg
          aria-hidden
          viewBox={G.viewBox}
          style={BOX}
          className="pointer-events-none absolute z-[1] overflow-visible [filter:drop-shadow(2px_2px_0_#1a1340)]"
        >
          <path d={G.band} vectorEffect="non-scaling-stroke" strokeWidth={3} strokeLinejoin="round" className="fill-ft-red stroke-ft-ink" />
          <path id={pathId} d={G.text} fill="none" />
          {/* Set to a fixed length (spacingAndGlyphs), so the fallback font before Lilita One loads can never run off the band. */}
          <text fontSize={FONT} dy={FONT * 0.36} className="fill-ft-cream font-ft-display">
            <textPath href={`#${pathId}`} startOffset="50%" textAnchor="middle" textLength={G.wordLength} lengthAdjust="spacingAndGlyphs">
              SHITHEAD
            </textPath>
          </text>
        </svg>
      ) : null}
      {show ? <span className="sr-only">Shithead</span> : null}
    </span>
  );
}
