"use client";

import { useEffect, useId, useRef } from "react";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { PRESS_CLASS } from "@/components/ui/press";
import { bestStarOf, MAX_STARS, totalStars, type JourneyProgress } from "@/lib/journey/progress";
import { aceSlots, backdropFor, CASTLE_LEVEL, JESTER_LEVEL, roadGeometry, roadNodes, ROW_HEIGHT, type RoadNode } from "@/lib/journey/roadView";
import type { Walk, WalkGeometry } from "@/lib/journey/walk";
import { CrownIcon, LockIcon, StarRow, StarShape } from "./parts";
import { RoadGreeting } from "./RoadGreeting";
import { RoadWalker } from "./RoadWalker";

const NODE = 66;
const NODE_BOSS = 80;
export const NODE_COMPACT = 46;
export const NODE_BOSS_COMPACT = 54;

export function nodeLabel(n: RoadNode): string {
  const base = `Level ${n.level.id}, ${n.level.title}`;
  if (n.state === "locked") return `${base}, locked`;
  if (n.boss && n.state === "beaten") return `${base}, boss beaten`;
  if (n.state === "beaten") return `${base}, beaten with ${n.stars} of 3 stars`;
  return `${base}, ${n.current ? "next up" : "open"}`;
}

/** A level key. `compact` is the smaller one the illustrated map uses so a stop does not hide its landmark (DEV-834). */
export function Node({ node, onOpen, compact = false }: { node: RoadNode; onOpen: (level: number) => void; compact?: boolean }) {
  const size = compact ? (node.boss ? NODE_BOSS_COMPACT : NODE_COMPACT) : node.boss ? NODE_BOSS : NODE;
  const face =
    node.state === "locked"
      ? "bg-[#8b84ad] text-ft-ink/70"
      : node.state === "beaten"
        ? "bg-ft-teal text-ft-ink"
        : "bg-ft-gold text-ft-ink";
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {node.current && (
        <span aria-hidden className="absolute -inset-2 rounded-full border-4 border-ft-gold motion-safe:animate-ping" />
      )}
      {node.boss && (
        <span aria-hidden className={`absolute left-1/2 z-10 -translate-x-1/2 -rotate-6 ${compact ? "-top-[18px]" : "-top-[22px]"}`}>
          <CrownIcon size={compact ? 22 : node.state === "locked" ? 24 : 28} />
        </span>
      )}
      <button
        type="button"
        data-level={node.level.id}
        data-state={node.state}
        aria-label={nodeLabel(node)}
        onClick={() => onOpen(node.level.id)}
        className={`ft-press ${PRESS_CLASS.md} relative grid cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink font-ft-display leading-none ${face}`}
        style={{ width: size, height: size, fontSize: compact ? (node.boss ? 26 : 22) : node.boss ? 32 : 28 }}
      >
        {node.state === "locked" ? <LockIcon size={compact ? 20 : node.boss ? 30 : 26} /> : node.level.id}
      </button>
      {!node.boss && node.state === "beaten" && (
        <span className="absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2">
          <StarRow earned={node.stars} size={compact ? 14 : 17} />
        </span>
      )}
    </div>
  );
}

/** The four Aces on the castle gate: filled as Glitter, Harambe, the Shark and the Reaper fall (DEV-822). */
export function AceGate({ progress, align }: { progress: JourneyProgress; align: "left" | "right" }) {
  const slots = aceSlots(progress);
  const got = slots.filter((a) => a.got).length;
  const sealGot = bestStarOf(progress, JESTER_LEVEL) >= 1;
  return (
    <div
      role="img"
      aria-label={`${got} of 4 Aces collected, royal seal ${sealGot ? "won" : "not yet won"}`}
      className={`mt-1.5 flex gap-1 ${align === "right" ? "justify-end" : "justify-start"}`}
    >
      {slots.map((a) => (
        <span
          key={a.suit}
          data-ace={a.suit}
          data-got={a.got || undefined}
          title={a.got ? `Ace from ${a.boss}` : `Beat ${a.boss} for this Ace`}
          className={`grid h-[26px] w-[20px] place-items-center rounded-[4px] border-2 border-ft-ink text-[14px] font-extrabold leading-none ${
            a.got
              ? `bg-ft-cream shadow-[0_0_8px_2px_#f9c22e] ${a.suit === "hearts" || a.suit === "diamonds" ? "text-ft-red" : "text-ft-ink"}`
              : "border-dashed bg-transparent text-transparent"
          }`}
        >
          {a.got ? a.glyph : "?"}
        </span>
      ))}
      <span
        data-seal="jester"
        data-got={sealGot || undefined}
        title={sealGot ? "The royal seal from the Jester" : "Beat the Jester for the royal seal"}
        className={`h-[26px] w-[26px] flex-none overflow-hidden rounded-full border-2 border-ft-ink ${
          sealGot ? "shadow-[0_0_8px_2px_#f9c22e]" : "border-dashed opacity-40 grayscale"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/avatars/jester.webp" alt="" width={26} height={26} className="h-full w-full object-cover" />
      </span>
    </div>
  );
}

/**
 * The top of the road and of the map: Home, the star total, the title and the one-line rule. Shared so the
 * two screens cannot drift apart. `compact` (the map window, DEV-894) is a smaller title and rule, so the
 * window gets the room.
 */
export function RoadHeader({ headingId, title, stars, compact = false }: { headingId: string; title: string; stars: number; compact?: boolean }) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <PillButton variant="secondary" size="sm" href="/">
          Home
        </PillButton>
        <span
          role="img"
          aria-label={`${stars} of ${MAX_STARS} stars`}
          className="inline-flex items-center gap-1.5 rounded-full border-[3px] border-ft-ink bg-ft-cream px-3 py-1 font-ft-display text-[20px] leading-none text-ft-ink shadow-[2px_3px_0_#0d0624]"
        >
          <StarShape filled size={22} />
          {stars}/{MAX_STARS}
        </span>
      </div>

      <h1
        id={headingId}
        className={`text-center font-ft-display font-normal leading-none text-ft-gold ${compact ? "mt-3 text-[32px]" : "mt-5 text-[40px]"}`}
        style={{ textShadow: compact ? "0 3px 0 #1a1340" : "0 4px 0 #1a1340" }}
      >
        {title}
      </h1>
      <p
        className={`mx-auto text-center font-bold leading-snug opacity-85 ${compact ? "mb-3 mt-2 max-w-[38ch] text-[13px]" : "mb-8 mt-3 max-w-[30ch] text-[16px]"}`}
      >
        Win a level to open the next (on a level without a boss, not finishing last is enough). Replay it on a harder star for more.
      </p>

    </>
  );
}

/**
 * The road screen (DEV-594): a vertical winding path of the eleven levels, level 1 at the top. Pure
 * view: it gets the progress and reports a tapped level; the container owns the sheet and the game.
 * A locked node is still tappable (the sheet says what opens it).
 */
/** Your picture on the road (DEV-767): where it stands, the walk to play and the host's greeting. */
export interface RoadWalkerProps {
  /** The picture URL; the walker is not drawn while it is unknown. */
  src: string | null;
  /** The stop it stands on when no walk is playing. */
  rest: number;
  walk: Walk | null;
  onWalkEnd?: () => void;
  greeting?: { speaker: string; text: string } | null;
  onGreetingDone?: () => void;
  /** Scroll the page along with the walk (default on; off inside a framed sample). */
  follow?: boolean;
  /**
   * Wait before walking (DEV-906: a story beat is on). The walker stays on the stop it came from; the mist (on
   * the map) still lifts.
   */
  hold?: boolean;
  /** Called once the mist has lifted for this walk (at once where there is no mist), so a story beat may start. */
  onLifted?: () => void;
}

export function RoadView({
  progress,
  onOpen,
  title = "Grandma's Deck",
  walker,
}: {
  progress: JourneyProgress;
  onOpen: (level: number) => void;
  title?: string;
  walker?: RoadWalkerProps;
}) {
  const headingId = useId();
  const nodes = roadNodes(progress);
  const geo = roadGeometry(nodes);
  const stars = totalStars(progress);
  const walkGeo: WalkGeometry = { box: { w: 100, h: geo.height }, points: geo.points, segments: geo.segments };
  // No mist on the road: a walk counts as lifted as soon as it is given (a story beat may start at once).
  const walkNow = walker?.walk ?? null;
  const onLifted = useRef(walker?.onLifted);
  useEffect(() => {
    onLifted.current = walker?.onLifted;
  });
  useEffect(() => {
    if (walkNow) onLifted.current?.();
  }, [walkNow]);

  return (
    <FeltPage>
      <main className="mx-auto flex min-h-screen w-full max-w-[460px] flex-col px-4 pb-16 pt-5">
        <RoadHeader headingId={headingId} title={title} stars={stars} />

        <div className="relative w-full" style={{ height: geo.height }} role="list" aria-labelledby={headingId}>
          {/* Layer 1: the backdrop card of each level. */}
          {nodes.map((n, i) => {
            const img = backdropFor(n.level.id);
            const locked = n.state === "locked";
            const labelOnRight = geo.points[i].x <= 50;
            return (
              <div key={n.level.id} aria-hidden className="absolute inset-x-0" style={{ top: i * ROW_HEIGHT, height: ROW_HEIGHT }}>
                <div className="absolute inset-x-0 inset-y-2 overflow-hidden rounded-[22px] border-[3px] border-ft-ink bg-ft-hero">
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full object-cover ${locked ? "opacity-35 grayscale" : "opacity-70"}`}
                    />
                  )}
                  <div
                    className={`absolute inset-0 ${labelOnRight ? "bg-gradient-to-l" : "bg-gradient-to-r"} from-ft-felt/90 via-ft-felt/45 to-ft-felt/10`}
                  />
                </div>
              </div>
            );
          })}

          {/* Layer 2: the road itself. */}
          <svg
            aria-hidden
            viewBox={`0 0 100 ${geo.height}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {geo.segments.map((d, i) => (
              <path key={`b${i}`} d={d} fill="none" stroke="#1a1340" strokeWidth={14} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ))}
            {geo.segments.map((d, i) => (
              <path
                key={`t${i}`}
                d={d}
                fill="none"
                stroke={nodes[i].state === "beaten" ? "#f9c22e" : "#7a63c8"}
                strokeWidth={7}
                strokeLinecap="round"
                strokeDasharray={nodes[i].state === "beaten" ? undefined : "2 14"}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>

          {/* Layer 3: the labels and the level keys. */}
          {nodes.map((n, i) => {
            const locked = n.state === "locked";
            const point = geo.points[i];
            const labelOnRight = point.x <= 50;
            const size = n.boss ? NODE_BOSS : NODE;
            return (
              <div key={n.level.id} role="listitem" className="absolute inset-x-0" style={{ top: i * ROW_HEIGHT, height: ROW_HEIGHT }}>
                <div
                  className={`absolute top-1/2 w-[35%] -translate-y-1/2 ${labelOnRight ? "right-3 text-right" : "left-3 text-left"} ${locked ? "opacity-70" : ""}`}
                >
                  <p className="m-0 text-[12px] font-extrabold uppercase tracking-[0.08em] text-ft-gold">
                    Level {n.level.id}
                    {n.level.boss ? `, boss` : ""}
                  </p>
                  <p className="m-0 font-ft-display text-[18px] leading-[1.05]" style={{ textShadow: "0 2px 0 #1a1340" }}>
                    {n.level.title}
                  </p>
                  <p className="m-0 mt-0.5 text-[12px] font-bold leading-tight opacity-90" style={{ textShadow: "0 1px 0 #1a1340" }}>
                    {n.level.rulesLine}
                  </p>
                  {n.level.id === CASTLE_LEVEL && <AceGate progress={progress} align={labelOnRight ? "right" : "left"} />}
                </div>
                <div className="absolute" style={{ left: `${point.x}%`, top: ROW_HEIGHT / 2 - size / 2, width: size, height: size, marginLeft: -size / 2 }}>
                  <Node node={n} onOpen={onOpen} />
                </div>
              </div>
            );
          })}

          {/* Layer 4: your picture, resting on the stop to play next or walking to it. */}
          {walker?.src && (
            <RoadWalker
              geo={walkGeo}
              src={walker.src}
              rest={walker.hold && walker.walk ? walker.walk.from : walker.rest}
              walk={walker.hold ? null : walker.walk}
              onWalkEnd={walker.onWalkEnd}
              follow={walker.follow}
            />
          )}
        </div>
      </main>
      {walker?.greeting && walker.onGreetingDone && (
        <RoadGreeting speaker={walker.greeting.speaker} text={walker.greeting.text} onDone={walker.onGreetingDone} />
      )}
    </FeltPage>
  );
}
