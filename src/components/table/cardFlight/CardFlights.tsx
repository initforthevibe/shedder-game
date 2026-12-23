"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { CentreCard } from "../TableCentre";
import type { FlightController, FlightGeo } from "./flightController";
import type { Ghost } from "./flightGhosts";

/** The flight: ease-out, 320 ms (inside the 280 to 380 ms the spec allows), 40 ms between cards. */
export const FLIGHT_MS = 320;
export const FLIGHT_STAGGER_MS = 40;
/** A card that did not happen flies back faster than it left. */
export const RETURN_MS = 220;
const EASE_OUT = "cubic-bezier(0.2, 0.7, 0.2, 1)";

function transformAt(g: FlightGeo, i: number, end: boolean): string {
  const { to, from } = g;
  const s = from[i];
  if (g.eat) {
    // Eating the pile: the stack leaves the pile and shrinks into the eater, a little rotated.
    if (!end) return `translate(${s.x - to.w / 2}px, ${s.y - to.h / 2}px)`;
    const tilt = (i % 2 === 0 ? -1 : 1) * (4 + (i % 3) * 3);
    return `translate(${g.eat.target.x - to.w / 2}px, ${g.eat.target.y - to.h / 2}px) scale(0.35) rotate(${tilt}deg)`;
  }
  if (end) return `translate(${to.x - to.w / 2}px, ${to.y - to.h / 2}px)`;
  const scale = Math.max(0.35, Math.min(1.4, s.w / to.w));
  const tilt = g.fadeIn ? 0 : (i % 2 === 0 ? -1 : 1) * 4;
  return `translate(${s.x - to.w / 2}px, ${s.y - to.h / 2}px) scale(${scale}) rotate(${tilt}deg)`;
}

/**
 * The ghosts of the card flight: cards drawn flying to the pile, on a fixed layer over the table
 * that takes no taps. Only transform and opacity move (Web Animations API), so no layout shifts.
 * The layer renders nothing when no flight runs, and a missing `animate` simply lands at once.
 */
export function CardFlights({ controller }: { controller: FlightController }) {
  const ghosts = useSyncExternalStore(controller.subscribe, controller.getGhosts, controller.getGhosts);
  if (ghosts.length === 0) return null;
  return (
    <div aria-hidden data-card-flights className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {ghosts.map((g) => (
        <FlightGhost key={g.id} ghost={g} geo={controller.geoOf(g.id)} controller={controller} />
      ))}
    </div>
  );
}

function FlightGhost({ ghost, geo, controller }: { ghost: Ghost; geo: FlightGeo | undefined; controller: FlightController }) {
  const els = useRef<(HTMLElement | null)[]>([]);
  const returning = ghost.status === "returning";
  const id = ghost.id;

  useEffect(() => {
    if (!geo) {
      controller.dispatch({ type: returning ? "returned" : "arrived", id });
      return;
    }
    const nodes = els.current.slice(0, geo.faces.length);
    const anims: Animation[] = [];
    let cancelled = false;
    const finish = () => {
      if (!cancelled) controller.dispatch({ type: returning ? "returned" : "arrived", id });
    };
    if (nodes.some((n) => !n || typeof n.animate !== "function")) {
      finish();
      return;
    }
    nodes.forEach((n, i) => {
      const el = n as HTMLElement;
      const from = transformAt(geo, i, returning);
      const to = transformAt(geo, i, !returning);
      const eat = geo.eat;
      const a = el.animate(
        eat
          ? [
              { transform: from, opacity: 1 },
              { opacity: 1, offset: 0.6 },
              { transform: to, opacity: 0, offset: 1 },
            ]
          : [
              { transform: from, opacity: geo.fadeIn && !returning ? 0 : 1 },
              { transform: to, opacity: 1, offset: 1 },
            ],
        {
          duration: eat ? eat.durationMs : returning ? RETURN_MS : FLIGHT_MS,
          delay: (returning ? 0 : geo.delayMs) + i * (eat ? eat.staggerMs : FLIGHT_STAGGER_MS),
          easing: EASE_OUT,
          fill: "both",
        },
      );
      anims.push(a);
    });
    // The ghost waits at the pile (or at its origin) after the last card lands: `fill: both`.
    const last = anims[anims.length - 1];
    if (last) last.onfinish = finish;
    else finish();
    return () => {
      cancelled = true;
      anims.forEach((a) => a.cancel());
    };
  }, [controller, geo, id, returning]);

  if (!geo) return null;
  return (
    <>
      {geo.faces.map((face, i) => (
        <span
          key={i}
          ref={(n) => {
            els.current[i] = n;
          }}
          data-flight-ghost={id}
          data-flight-state={returning ? "returning" : "flying"}
          className="absolute left-0 top-0 block will-change-transform"
          style={{ width: geo.to.w, height: geo.to.h, transform: transformAt(geo, i, !returning), opacity: 0 }}
        >
          <CentreCard card={face} faceDown={geo.faceDown} />
        </span>
      ))}
    </>
  );
}
