"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { PRESS_CLASS } from "@/components/ui/press";
import { rewatchBeat } from "@/lib/journey/beats";
import { cameraOffset } from "@/lib/journey/camera";
import { FOG_LIFT_MS, fogFrontier, fogTopPct, pinVisible } from "@/lib/journey/fog";
import { LEVEL_COUNT, levelById } from "@/lib/journey/levels";
import { labelSide, MAP_HALF_HEIGHT, MAP_HEIGHT, MAP_IMAGES, MAP_WIDTH, mapWalkGeometry, stopFor } from "@/lib/journey/mapLayout";
import { blockedLine, frontierLevel, standAnnouncement, type BlockReason, type StepDir } from "@/lib/journey/mapSteps";
import { bestStarOf, totalStars, type JourneyProgress } from "@/lib/journey/progress";
import { CASTLE_LEVEL, roadNodes, type RoadNode } from "@/lib/journey/roadView";
import type { Walk } from "@/lib/journey/walk";
import { CrownIcon, PlayIcon, StarRow } from "./parts";
import { AceGate, Node, NODE_BOSS_COMPACT, NODE_COMPACT, RoadHeader, RoadView, type RoadWalkerProps } from "./RoadView";
import { RoadGreeting } from "./RoadGreeting";
import { RoadWalker } from "./RoadWalker";
import { useMapSteps, type StepKeyHandlers } from "./useMapSteps";

/** The walker stands this far above its stop on the map (a bit under the road's 52). */
const MAP_LIFT = 40;
const MAP_WALKER = 40;
/** How long the "Beat ... first." balloon stays after a blocked step. */
const BALLOON_MS = 2400;

const GEO = mapWalkGeometry();

const BLOCK_SAY: Record<Exclude<BlockReason, "frontier">, string> = {
  start: "This is the first stop.",
  end: "This is the end of the road.",
};

/**
 * The label beside a stop: a small cream sticker with the level's title (the rules line is for screen readers,
 * the level sheet shows it), on the side away from the painted path (`labelSide`). Readable on any painting, never hides the key.
 */
function StopLabel({ node, side, size, xPct }: { node: RoadNode; side: "left" | "right"; size: number; xPct: number }) {
  const gap = size / 2 + 5;
  const room = side === "right" ? 100 - xPct : xPct;
  return (
    <div
      className={`pointer-events-none absolute top-0 -translate-y-1/2 ${side === "right" ? "text-left" : "text-right"} ${node.state === "locked" ? "opacity-90" : ""}`}
      style={{
        [side === "right" ? "left" : "right"]: gap,
        width: "max-content",
        maxWidth: `min(104px, calc(${room}cqw - ${gap + 6}px))`,
      }}
    >
      <div className="rounded-[9px] border-2 border-ft-ink bg-ft-cream px-1.5 py-[3px] text-ft-ink shadow-[2px_2px_0_#1a1340]">
        <p className="m-0 font-ft-display text-[12.5px] leading-[1.05]">{node.level.title}</p>
        <span className="sr-only">{node.level.rulesLine}</span>
      </div>
    </div>
  );
}

/**
 * The mist over the road ahead (DEV-894, slice 2): a cream-grey cloud bank with a scalloped ink edge from
 * `topPct` down to the bottom of the map. It slides down (900 ms) when the frontier moves; a cut under
 * reduced motion. Decoration only: the stops beneath it are not drawn at all.
 */
function Fog({ topPct }: { topPct: number }) {
  return (
    <div
      aria-hidden
      data-map-fog
      className="pointer-events-none absolute inset-x-0 bottom-0 z-10 transition-[top] duration-[900ms] ease-in-out motion-reduce:transition-none"
      style={{ top: `${topPct}%` }}
    >
      <div
        className="absolute inset-x-0 -top-[26px] h-[26px]"
        style={{
          background:
            "radial-gradient(circle at 22px 26px, #e6dff0 21px, transparent 22px) 0 0 / 44px 26px repeat-x," +
            "radial-gradient(circle at 22px 26px, #1a1340 24px, transparent 25px) 0 0 / 44px 26px repeat-x",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(40% 9% at 22% 6%, #f4f0f8 0, transparent 100%)," +
            "radial-gradient(35% 7% at 78% 14%, #f1ecf7 0, transparent 100%)," +
            "radial-gradient(45% 8% at 40% 30%, #ece6f3 0, transparent 100%)," +
            "linear-gradient(180deg, #e6dff0 0, #d9d0e6 40%, #cfc6de 100%)",
        }}
      />
      <p className="absolute inset-x-0 top-3 m-0 text-center">
        <span className="inline-block max-w-[88%] -rotate-2 text-balance rounded-[10px] border-2 border-ft-ink bg-ft-cream px-2.5 py-1 font-ft-display text-[13px] leading-tight text-ft-ink shadow-[2px_2px_0_#1a1340]">
          The road ahead is too cloudy to continue. Complete the current level to get to the next stage.
        </span>
      </p>
    </div>
  );
}

/** The goal above the window (DEV-894): the castle, its four Ace slots and the Jester's seal, always visible, even under the mist. */
function AceStrip({ progress }: { progress: JourneyProgress }) {
  const castle = levelById(CASTLE_LEVEL);
  return (
    <div
      data-ace-strip
      className="mb-3 flex items-center justify-between gap-3 rounded-[16px] border-[3px] border-ft-ink bg-ft-cream px-3 py-1.5 text-ft-ink shadow-[0_4px_0_#0d0624]"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex-none -rotate-6">
          <CrownIcon size={24} />
        </span>
        <div className="min-w-0">
          <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#b3541e]">Collect the Aces</p>
          <p className="m-0 font-ft-display text-[15px] leading-[1.05]">{castle?.title}</p>
          <span className="sr-only">, level {CASTLE_LEVEL}</span>
        </div>
      </div>
      <div className="-mt-1.5 flex-none">
        <AceGate progress={progress} align="right" />
      </div>
    </div>
  );
}

/** A round walking key under the window: up walks to the previous stop, down to the next. Hold to keep walking. */
function StepKey({ dir, handlers }: { dir: StepDir; handlers: StepKeyHandlers }) {
  return (
    <button
      type="button"
      data-step={dir}
      aria-label={dir === "up" ? "Walk to the previous stop" : "Walk to the next stop"}
      className={`ft-press ${PRESS_CLASS.md} relative grid h-[52px] w-[52px] flex-none cursor-pointer touch-none select-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream text-ft-ink`}
      {...handlers}
    >
      <svg aria-hidden viewBox="0 0 24 24" width={26} height={26} className={dir === "down" ? "rotate-180" : undefined}>
        <path d="M5 15 L12 8 L19 15" fill="none" stroke="#1a1340" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/** The stop you stand on, under the window: its number, title, stars or "Next up", and the Play key (opens the level sheet). */
function LevelCard({
  level,
  progress,
  frontier,
  onPlay,
  onWatch,
}: {
  level: number;
  progress: JourneyProgress;
  frontier: number;
  onPlay: () => void;
  /** Watch the level's clip again (DEV-906); the key shows only when the level is passed and its beat has a clip. */
  onWatch?: () => void;
}) {
  const l = levelById(level);
  if (!l) return null;
  const stars = bestStarOf(progress, level);
  return (
    <div data-level-card className="min-w-0 flex-1 rounded-[16px] border-[3px] border-ft-ink bg-ft-panel px-3 py-2 text-center shadow-[0_4px_0_#0d0624]">
      <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.08em] text-ft-gold">
        Level {level}
        {l.boss ? ", boss" : ""}
      </p>
      <p className="m-0 font-ft-display text-[17px] leading-[1.1]">{l.title}</p>
      <div className="mt-1 flex min-h-[20px] items-center justify-center gap-1.5 text-[13px] font-bold">
        {stars > 0 ? (
          <>
            {!l.boss && <StarRow earned={stars} size={16} />}
            <span className="opacity-90">{level === frontier && level === LEVEL_COUNT ? "All beaten" : "Beaten"}</span>
          </>
        ) : (
          <span className="text-ft-gold">Next up</span>
        )}
      </div>
      <div className="mt-2">
        <PillButton variant="go" size="sm" onClick={onPlay} aria-label={`Play level ${level}, ${l.title}`} className="w-full">
          Play
        </PillButton>
        {onWatch && rewatchBeat(level, progress) && (
          <PillButton variant="secondary" size="sm" onClick={onWatch} aria-label={`Watch the level ${level} story clip again`} className="mt-2 w-full">
            <PlayIcon /> Watch again
          </PillButton>
        )}
      </div>
    </div>
  );
}

/**
 * The Story Mode map window (DEV-894, spec `2026-11-23-story-map-window-design.md`, on the clay map of
 * DEV-834): a rounded fixed-height window on the two stacked map halves, a camera that keeps your picture in
 * the middle, up and down keys (and arrow keys, a vertical swipe, a tap on a visible stop) that walk you one
 * stop at a time, back to any stop you reached but never past the first level you have not beaten (a bump
 * and a balloon naming it). The road beyond that level is under a mist that lifts after a win, before the
 * walk to the next stop and the host's greeting (a story beat, DEV-906, plays between the two: `walker.hold`). The castle and its Aces sit in a strip above the window.
 * Same props as `RoadView`, which it falls back to when an image cannot load. Where you stand is UI state only.
 */
export function MapView({
  progress,
  onOpen,
  onWatch,
  title = "Grandma's Deck",
  walker,
  images = MAP_IMAGES,
  windowHeight,
  keysActive = true,
  fog = true,
}: {
  progress: JourneyProgress;
  onOpen: (level: number) => void;
  /** Watch a passed level's story clip again (DEV-906). */
  onWatch?: (level: number) => void;
  title?: string;
  walker?: RoadWalkerProps;
  /** The two image sources, top then bottom; the style guide passes a broken one to show the fallback. */
  images?: readonly [string, string];
  /** A fixed window height in px (the style guide frames); by default about 58 percent of the screen, at most 560. */
  windowHeight?: number;
  /** Arrow keys walk only while nothing else (the level sheet, a scene) is open. */
  keysActive?: boolean;
  /** The mist over the road ahead (off shows the whole map, the slice 1 window). */
  fog?: boolean;
}) {
  const headingId = useId();
  const [failed, setFailed] = useState(false);
  const refs = useRef<(HTMLImageElement | null)[]>([]);
  const nodes = roadNodes(progress);
  const stars = totalStars(progress);
  const frontier = frontierLevel(progress);
  const winWalk: Walk | null = walker?.walk ?? null;

  // The walk after a win: the mist first lifts from the stop you came from (900 ms), then you walk. While
  // `hold` is on (DEV-906: a story beat plays once the mist has lifted) the walker waits on its stop.
  const hold = walker?.hold ?? false;
  const [stage, setStage] = useState<{ walk: Walk; s: "lifting" | "lifted" | "walking" } | null>(null);
  const stageNow = stage && winWalk && stage.walk === winWalk ? stage.s : null;
  useEffect(() => {
    if (!winWalk || stageNow === "walking") return;
    if (stageNow === "lifted") {
      if (hold) return;
      const t = window.setTimeout(() => setStage({ walk: winWalk, s: "walking" }), 0);
      return () => window.clearTimeout(t);
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next: "lifting" | "lifted" = !fog || reduce || stageNow === "lifting" ? "lifted" : "lifting";
    const delay = stageNow === "lifting" ? FOG_LIFT_MS : next === "lifting" ? 60 : 0;
    const t = window.setTimeout(() => setStage({ walk: winWalk, s: next }), delay);
    return () => window.clearTimeout(t);
  }, [winWalk, stageNow, fog, hold]);
  const onLifted = useRef(walker?.onLifted);
  useEffect(() => {
    onLifted.current = walker?.onLifted;
  });
  useEffect(() => {
    if (stageNow === "lifted") onLifted.current?.();
  }, [stageNow]);

  const steps = useMapSteps({ start: walker?.rest ?? frontier, frontier, enabled: !winWalk, keysActive });
  const standing = winWalk ? winWalk.from : steps.state.at;
  const walkerWalk = winWalk ? (stageNow === "walking" ? winWalk : null) : steps.state.walk;
  const walking = walkerWalk !== null;
  const onWalkEnd = () => {
    if (winWalk) {
      steps.place(winWalk.to);
      walker?.onWalkEnd?.();
    } else steps.walkEnded();
  };

  const shownFrontier = fog ? fogFrontier(frontier, winWalk, stageNow !== null) : LEVEL_COUNT;
  const fogTop = fog ? fogTopPct(shownFrontier) : null;

  // A blocked step: the bump plays on the walker, the balloon names the level to beat for a moment.
  const bump = steps.state.bump;
  const [hiddenSeq, setHiddenSeq] = useState(0);
  const bumpSeq = bump?.seq ?? 0;
  useEffect(() => {
    if (bumpSeq === 0) return;
    const t = window.setTimeout(() => setHiddenSeq(bumpSeq), BALLOON_MS);
    return () => window.clearTimeout(t);
  }, [bumpSeq]);
  const bumpActive = bump !== null && bump.seq !== hiddenSeq && !walking;
  const bumpText = bump ? (bump.reason === "frontier" ? blockedLine(frontier) : BLOCK_SAY[bump.reason]) : "";
  const liveText = walking ? "" : bumpActive ? bumpText : standAnnouncement(standing, progress);

  // An image can fail before React attaches onError (server-rendered markup), so look at it once mounted.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (refs.current.some((img) => img && img.complete && img.naturalWidth === 0)) setFailed(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  // The camera: the map (`world`) slides under the window so the walker stays in the middle. Measured
  // sizes and the focus live in refs and are painted by direct style updates, never in React state.
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const cam = useRef({ vp: 0, h: 0, focus: GEO.points[standing - 1]?.y ?? 0 });
  const paintRef = useRef(() => {});
  useLayoutEffect(() => {
    paintRef.current = () => {
      const w = world.current;
      if (!w) return;
      const off = cameraOffset((cam.current.focus / MAP_HEIGHT) * 100, cam.current.vp, cam.current.h);
      w.style.transform = `translate3d(0, ${Math.round(off)}px, 0)`;
    };
    const vp = viewport.current;
    const w = world.current;
    if (!vp || !w) return;
    const measure = () => {
      cam.current.vp = vp.clientHeight;
      cam.current.h = w.clientHeight;
      paintRef.current();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    ro.observe(w);
    return () => ro.disconnect();
  }, [failed]);

  // Standing still: centre on the stop (a walk moves the camera itself, frame by frame, through onMove).
  const restPoint = winWalk ? winWalk.from : steps.state.at;
  useLayoutEffect(() => {
    if (walking) return;
    cam.current.focus = GEO.points[restPoint - 1]?.y ?? cam.current.focus;
    paintRef.current();
  }, [restPoint, walking]);
  const onMove = (_x: number, y: number) => {
    cam.current.focus = y;
    paintRef.current();
  };

  const tapStop = (level: number) => {
    if (winWalk) return;
    if (level === steps.state.at && !steps.state.walk) onOpen(level);
    else steps.jump(level);
  };

  if (failed) return <RoadView progress={progress} onOpen={onOpen} title={title} walker={walker} />;

  return (
    <FeltPage>
      <main className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col px-4 pb-10 pt-5">
        <RoadHeader headingId={headingId} title={title} stars={stars} compact />
        <AceStrip progress={progress} />

        {/* The window: a fixed rounded box; the map slides inside it. Vertical swipes walk. */}
        <div
          ref={viewport}
          data-map-window
          role="group"
          aria-labelledby={headingId}
          className="relative w-full touch-none select-none overflow-hidden rounded-[26px] border-[3px] border-ft-ink bg-ft-hero shadow-[0_6px_0_#0d0624]"
          style={windowHeight ? { height: windowHeight } : { height: "min(58svh, 560px)", minHeight: 260 }}
          {...steps.swipeHandlers}
        >
          <div
            ref={world}
            data-journey-map
            className="absolute inset-x-0 top-0 will-change-transform"
            style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}`, containerType: "inline-size" }}
          >
            {/* Layer 1: the painted map, two halves; the lower one loads lazily. */}
            <div aria-hidden className="absolute inset-0 flex flex-col">
              {images.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i}
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  src={src}
                  alt=""
                  width={MAP_WIDTH}
                  height={MAP_HALF_HEIGHT}
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  onError={() => setFailed(true)}
                  className="block h-auto w-full select-none"
                />
              ))}
            </div>

            {/* Layer 2: the way still ahead, dotted over the painted path (what you have walked stays plain gold). */}
            <svg aria-hidden viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
              {GEO.segments.map((d, i) =>
                nodes[i].state === "beaten" ? null : (
                  <path key={i} d={d} fill="none" stroke="#1a1340" strokeOpacity={0.7} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 11" vectorEffect="non-scaling-stroke" />
                ),
              )}
            </svg>

            {/* Layer 3: a key and a label on every stop you can reach; the ones beyond stay hidden under the mist. */}
            <div role="list" aria-label={`Stops on ${title}`} className="absolute inset-0">
              {nodes.map((n) => {
                const stop = stopFor(n.level.id);
                if (!stop) return null;
                if (fog && !pinVisible(n.level.id, shownFrontier)) return null;
                const size = n.boss ? NODE_BOSS_COMPACT : NODE_COMPACT;
                const revealed = winWalk !== null && n.level.id === winWalk.to;
                return (
                  <div
                    key={n.level.id}
                    role="listitem"
                    className={`absolute h-0 w-0 ${revealed ? "motion-safe:animate-[ft-scene-fade_900ms_ease-out_both]" : ""}`}
                    style={{ left: `${stop.x}%`, top: `${stop.y}%` }}
                  >
                    <div className="absolute" style={{ left: -size / 2, top: -size / 2, width: size, height: size }}>
                      <Node node={n} onOpen={tapStop} compact />
                    </div>
                    <StopLabel node={n} side={labelSide(n.level.id)} size={size} xPct={stop.x} />
                  </div>
                );
              })}
            </div>

            {/* Layer 4: the mist over the road ahead. */}
            {fogTop !== null && <Fog topPct={fogTop} />}

            {/* Layer 5: your picture, resting on the stop you stand on or walking the painted path. */}
            {walker?.src && (
              <RoadWalker
                geo={GEO}
                lift={MAP_LIFT}
                size={MAP_WALKER}
                src={walker.src}
                rest={standing}
                walk={walkerWalk}
                onWalkEnd={onWalkEnd}
                follow={false}
                skipOnTap={winWalk !== null}
                onMove={onMove}
                bump={bumpSeq}
              />
            )}
          </div>

          {/* The balloon after a blocked step at the frontier. */}
          {bumpActive && bump?.reason === "frontier" && (
            <div aria-hidden className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex justify-center">
              <span
                key={bump.seq}
                data-map-balloon
                className="rounded-[14px] border-[3px] border-ft-ink bg-ft-cream px-3 py-1.5 font-ft-display text-[16px] leading-tight text-ft-ink shadow-[0_4px_0_#1a1340] motion-safe:animate-[ft-map-balloon_200ms_ease-out_both]"
              >
                {bumpText}
              </span>
            </div>
          )}
        </div>

        {/* The walking keys and the stop you stand on. */}
        <div className="mt-4 flex items-center gap-3">
          <StepKey dir="up" handlers={steps.keyHandlers("up")} />
          <LevelCard level={standing} progress={progress} frontier={frontier} onPlay={() => onOpen(standing)} onWatch={onWatch ? () => onWatch(standing) : undefined} />
          <StepKey dir="down" handlers={steps.keyHandlers("down")} />
        </div>
        <p className="sr-only" aria-live="polite" role="status">
          {liveText}
        </p>
      </main>
      {walker?.greeting && walker.onGreetingDone && (
        <RoadGreeting speaker={walker.greeting.speaker} text={walker.greeting.text} onDone={walker.onGreetingDone} />
      )}
    </FeltPage>
  );
}
