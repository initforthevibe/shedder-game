"use client";

import { useEffect, useRef } from "react";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { walkDurationMs, walkSpan, type Walk, type WalkGeometry } from "@/lib/journey/walk";

const SIZE = 44;
/** The walker stands this many px above a stop's centre by default, so the stop's key stays visible and tappable. */
const LIFT = 52;

/**
 * Your picture on the road (DEV-767): rests on the stop to play next and, after you pass a level, walks
 * the road to the next one. The walk is `transform`-free positioning by direct style updates along the real
 * road path (no state per frame), skipped to its end by any tap, and a plain cut under reduced motion.
 * Decoration only: `aria-hidden`, never takes a tap. It works on any `WalkGeometry` (the plain road or the
 * illustrated map, DEV-834) and is placed in percent of the geometry's box, so it scales with its parent.
 * It walks backwards too (DEV-894, the map window): the same hops traversed from their end, and it reports
 * every point it stands on through `onMove` so a camera can follow it without React state per frame.
 */
export function RoadWalker({
  geo,
  lift = LIFT,
  size = SIZE,
  src,
  rest,
  walk,
  onWalkEnd,
  follow = true,
  skipOnTap = true,
  onMove,
  bump = 0,
}: {
  geo: WalkGeometry;
  /** Px above a stop's centre where the walker stands (default 52). */
  lift?: number;
  /** Picture size in px (default 44). */
  size?: number;
  /** The picture to draw (a `/avatars/..` or upload URL). */
  src: string;
  /** The level the walker stands on when no walk is playing. */
  rest: number;
  walk: Walk | null;
  onWalkEnd?: () => void;
  /** Scroll the page to the destination while walking (off inside a framed sample and the map window). */
  follow?: boolean;
  /** Any tap anywhere ends the walk at once (on for the walk after a win; off for steps you take yourself). */
  skipOnTap?: boolean;
  /** Called with every point the walker is placed on, in the geometry's units (the map window's camera). */
  onMove?: (x: number, y: number) => void;
  /** A blocked step: each new number plays one small bump (none under reduced motion). */
  bump?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const pathEl = useRef<SVGPathElement>(null);
  const endRef = useRef(onWalkEnd);
  const moveRef = useRef(onMove);
  useEffect(() => {
    endRef.current = onWalkEnd;
    moveRef.current = onMove;
  });

  const start = geo.points[(walk ? walk.from : rest) - 1];
  const from = walk?.from;
  const to = walk?.to;

  useEffect(() => {
    if (from === undefined || to === undefined) return;
    const node = el.current;
    const path = pathEl.current;
    const a = geo.points[from - 1];
    const b = geo.points[to - 1];
    if (!node || !path || !a || !b) return;
    const place = (x: number, y: number) => {
      node.style.left = `${(x / geo.box.w) * 100}%`;
      node.style.top = `${(y / geo.box.h) * 100}%`;
      moveRef.current?.(x, y);
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      place(b.x, b.y);
      endRef.current?.();
      return;
    }

    const span = walkSpan({ from, to });
    const segments = span.segments.map((i) => geo.segments[i]);
    path.setAttribute("d", segments.join(" "));
    const length = path.getTotalLength();
    // A walk back up runs the same path from its end.
    const at = (k: number) => (span.reverse ? length * (1 - k) : length * k);
    const duration = walkDurationMs(segments.length);
    place(a.x, a.y);

    // Bring the destination into view while the walker goes there.
    const road = node.parentElement;
    if (follow && road) {
      const rect = road.getBoundingClientRect();
      const top = window.scrollY + rect.top + (b.y / geo.box.h) * rect.height - window.innerHeight / 2;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }

    let raf = 0;
    let t0 = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      if (skipOnTap) window.removeEventListener("pointerdown", finish);
      place(b.x, b.y);
      endRef.current?.();
    };
    const step = (now: number) => {
      if (done) return;
      if (!t0) t0 = now;
      const k = Math.min(1, (now - t0) / duration);
      const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const p = path.getPointAtLength(at(eased));
      place(p.x, p.y);
      if (k < 1) raf = requestAnimationFrame(step);
      else finish();
    };
    raf = requestAnimationFrame(step);
    if (skipOnTap) window.addEventListener("pointerdown", finish, { once: true });
    return () => {
      done = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", finish);
    };
  }, [from, to, geo, follow, skipOnTap]);

  return (
    <>
      <svg aria-hidden width={0} height={0} className="pointer-events-none absolute">
        <path ref={pathEl} d="M0 0" />
      </svg>
      <div
        ref={el}
        aria-hidden
        data-road-walker
        className="pointer-events-none absolute z-20"
        style={{
          left: `${(start.x / geo.box.w) * 100}%`,
          top: `${(start.y / geo.box.h) * 100}%`,
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: -size / 2 - lift,
        }}
      >
        <div key={bump} className={bump > 0 ? "motion-safe:animate-[ft-map-bump_380ms_ease-out]" : undefined}>
          <AvatarRing src={src} alt="" size={size} />
        </div>
      </div>
    </>
  );
}
