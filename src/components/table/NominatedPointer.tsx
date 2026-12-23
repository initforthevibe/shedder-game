"use client";

import { pointerFor, type PointerSpot } from "./pointerPlacement";

/**
 * A flat sticker hand with an extended index finger (ft-face fill, pink cuff, 3px ink outline,
 * hard offset shadow), drawn pointing right; the fingertip is at (31, 8.8) of the 32 x 22 box.
 * One outline (no overlapping shapes), so it stays readable at 30px; two thin creases mark the
 * curled fingers.
 */
function PointingHand({ className }: { className: string }) {
  const outline = { vectorEffect: "non-scaling-stroke" as const, strokeWidth: 3, strokeLinejoin: "round" as const };
  const crease = { vectorEffect: "non-scaling-stroke" as const, strokeWidth: 1.5, strokeLinecap: "round" as const, fill: "none" };
  return (
    <svg
      aria-hidden
      viewBox="0 0 32 22"
      className={`block overflow-visible [filter:drop-shadow(2px_2px_0_#1a1340)] ${className}`}
    >
      <g className="stroke-ft-ink">
        <rect {...outline} x="0.8" y="6" width="5" height="12.5" rx="1.4" className="fill-ft-pink" />
        <path
          {...outline}
          className="fill-ft-face"
          d="M5.8 7.4 C8.6 4.2 12.6 4.4 14.8 6 L28.4 6 A2.8 2.8 0 0 1 28.4 11.6 L18 11.6 A2.1 2.1 0 0 1 18 15.2 A2 2 0 0 1 17.4 18.4 A2 2 0 0 1 15.2 21 L10 21 C7.4 21 5.8 19.4 5.8 17 Z"
        />
        <path {...crease} d="M13.4 15.2 H17.6 M13.2 18.4 H16.8" />
      </g>
    </svg>
  );
}

/**
 * The pointing hand by a nominated seat: outside the avatar ring on the side given by
 * `pointerFor(position)`, its fingertip a few px off the ring, pointing at the avatar. Place it
 * inside a `relative` box the size of the avatar. A gentle jab along the finger (transform only,
 * motion-safe); it pops in and out with the nomination. Decorative: the seat's label says
 * "nominated".
 */
export function NominatedPointer({ position, sizeClass }: { position: PointerSpot; sizeClass: string }) {
  const { angle, anchor, flip } = pointerFor(position);
  return (
    <span
      aria-hidden
      data-nominated-pointer={position}
      className="pointer-events-none absolute size-0"
      style={{ left: `${anchor.x}%`, top: `${anchor.y}%` }}
    >
      {/* Rotated frame: +x is the pointing direction, the origin is the fingertip. */}
      <span className="absolute left-0 top-0 block size-0" style={{ transform: `rotate(${angle}deg)${flip ? " scaleY(-1)" : ""}` }}>
        <span className="ft-jab absolute left-0 top-0 block size-0">
          <span className="absolute left-0 top-0 block -translate-x-[calc(97%+3px)] -translate-y-[40%]">
            <PointingHand className={sizeClass} />
          </span>
        </span>
      </span>
    </span>
  );
}
