"use client";

import { useEffect, useReducer, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { initialSteps, mapStepReducer, swipeDir, type StepDir, type StepState } from "@/lib/journey/mapSteps";

/** Keys and pointer handlers for one on-screen walking key (up or down). */
export interface StepKeyHandlers {
  onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

/**
 * Input for the Story Mode map window (DEV-894): the on-screen up and down keys (hold to keep walking),
 * the arrow keys and a vertical swipe on the window all go through `mapStepReducer`, one hop at a time;
 * a step pressed during a walk waits for it. `enabled` false (the walk after a win, a sheet or a scene open)
 * ignores every input. The rules are pure (`mapSteps.ts`); this hook only wires the events.
 */
export function useMapSteps({ start, frontier, enabled, keysActive }: { start: number; frontier: number; enabled: boolean; keysActive: boolean }) {
  const startAt = Math.max(1, Math.min(start, frontier));
  const [state, dispatch] = useReducer(mapStepReducer, startAt, initialSteps);
  // The account's progress can arrive after the map has mounted with local progress.
  useEffect(() => {
    if (enabled) dispatch({ type: "syncStart", at: startAt });
  }, [enabled, startAt]);
  // The direction still held down (a key or the on-screen key), read when a walk ends to keep walking.
  const held = useRef<StepDir | null>(null);
  const enabledRef = useRef(enabled);
  const frontierRef = useRef(frontier);
  useEffect(() => {
    enabledRef.current = enabled;
    frontierRef.current = frontier;
    if (!enabled) held.current = null;
  });

  const step = (dir: StepDir) => {
    if (!enabledRef.current) return;
    dispatch({ type: "step", dir, frontier: frontierRef.current });
  };

  // Arrow keys on a keyboard, while nothing else (a sheet, a scene, a text field) has them.
  useEffect(() => {
    if (!keysActive) return;
    const dirOf = (key: string): StepDir | null => (key === "ArrowUp" ? "up" : key === "ArrowDown" ? "down" : null);
    const onDown = (e: KeyboardEvent) => {
      const dir = dirOf(e.key);
      if (!dir || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      if (!enabledRef.current) return;
      held.current = dir;
      dispatch({ type: "step", dir, frontier: frontierRef.current });
    };
    const onUp = (e: KeyboardEvent) => {
      if (dirOf(e.key) === held.current) held.current = null;
    };
    const release = () => {
      held.current = null;
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", release);
    };
  }, [keysActive]);

  /** Handlers for the on-screen key of one direction: press and hold walks on, a keyboard click steps once. */
  const keyHandlers = (dir: StepDir): StepKeyHandlers => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      held.current = dir;
      step(dir);
    },
    onPointerUp: () => {
      held.current = null;
    },
    onPointerCancel: () => {
      held.current = null;
    },
    // A pointer press already stepped; a click from Enter or Space (detail 0) steps once.
    onClick: (e) => {
      if (e.detail === 0) step(dir);
    },
    onContextMenu: (e) => e.preventDefault(),
  });

  // A vertical swipe on the window; the click that follows a swipe is swallowed once.
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const swipeHandlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      swiped.current = false;
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      const p = press.current;
      press.current = null;
      if (!p || p.id !== e.pointerId) return;
      const dir = swipeDir(e.clientX - p.x, e.clientY - p.y);
      if (!dir) return;
      swiped.current = true;
      step(dir);
    },
    onPointerCancel: () => {
      press.current = null;
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!swiped.current) return;
      swiped.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  const jump = (to: number) => {
    if (!enabledRef.current) return;
    dispatch({ type: "jump", to, frontier: frontierRef.current });
  };
  const walkEnded = () => dispatch({ type: "walkEnd", held: held.current, frontier: frontierRef.current });
  const place = (at: number) => dispatch({ type: "place", at, frontier: frontierRef.current });

  return { state: state as StepState, step, jump, walkEnded, place, keyHandlers, swipeHandlers };
}
