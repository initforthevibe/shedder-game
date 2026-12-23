"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DRAG_THRESHOLD_PX, isDrop } from "./dragPlay";
import { PHONE_DROP_SLOP_PX, TOUCH_GHOST_LIFT_PX, stepSwipe, type SwipeState, type SwipeStep } from "./swipePlay";

/** What the hand row and your table cards need to start a drag. */
export interface CardDragApi {
  /** A pointer press on a card button. `stackIds`: the cards of a grouped hand stack the button stands for. */
  onPress: (e: React.PointerEvent, cardId: string, stackIds?: string[]) => void;
  /** The cards being dragged right now (their source cards dim); empty when no drag runs. */
  ids: ReadonlySet<string>;
}

/** What the pile (in TableCentre) needs to be a drop target. */
export interface PileDrop {
  setEl: (el: HTMLElement | null) => void;
  /** A drag is running: show the "drop here" ring. The same for every card. */
  active: boolean;
  /** The pointer is over the pile (plus the margin): the ring brightens. */
  over: boolean;
}

/**
 * Drag a card (or the selection) onto the pile: with a mouse or pen on the desktop table (`mode: "desktop"`),
 * or by swiping up with a finger on the phone table (`mode: "phone"`; the pure rules are in `swipePlay.ts`: a
 * mostly-upward move from a card becomes a drag, a sideways one is the hand row's native scroll, the ghost
 * rides above the finger, a release over the pile plus 48px or a fast upward flick plays). Each mode accepts
 * only its own pointer type, so the desktop's mouse behaviour is unchanged and a touch never starts a mouse drag.
 *
 * A press starts a session; document-level listeners (pointermove, pointerup, pointercancel, window
 * blur, Escape in the capture phase, contextmenu, dragstart) are attached then and always removed by
 * `end()`: on release, cancel, blur, Escape, unmount, and when `enabled` turns false (the turn ends, a
 * sheet or pop-up opens). Nothing happens under `DRAG_THRESHOLD_PX` (touch: `SWIPE_LOCK_PX`), so the press
 * stays a click or tap. After a real drag the click that follows the release is swallowed once, so the
 * card does not also toggle.
 *
 * The pointer position never goes through React state: the ghost is moved by a direct style update, so
 * a pointer move re-renders nothing. State changes only at the edges (start, over the pile or not, end).
 */
export function useFeltDrag({
  enabled,
  mode = "desktop",
  onDrop,
}: {
  enabled: boolean;
  mode?: "desktop" | "phone";
  onDrop: (ids: string[]) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const pileRef = useRef<HTMLElement | null>(null);
  const ghostRef = useRef<HTMLElement | null>(null);
  const pos = useRef({ x: 0, y: 0 });
  const cleanup = useRef<(() => void) | null>(null);
  const enabledRef = useRef(enabled);
  const modeRef = useRef(mode);
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    enabledRef.current = enabled;
    modeRef.current = mode;
    onDropRef.current = onDrop;
  });

  const moveGhost = useCallback(() => {
    const el = ghostRef.current;
    if (el) el.style.transform = `translate3d(${pos.current.x}px, ${pos.current.y}px, 0)`;
  }, []);
  /** The ghost's element (a callback ref): placed at the pointer as soon as it mounts. */
  const setGhost = useCallback(
    (el: HTMLElement | null) => {
      ghostRef.current = el;
      moveGhost();
    },
    [moveGhost],
  );
  const setPile = useCallback((el: HTMLElement | null) => {
    pileRef.current = el;
  }, []);

  /** Ends a running session (or does nothing): removes every listener and restores the page. */
  const end = useCallback(() => {
    cleanup.current?.();
  }, []);

  /**
   * A finger on a card (phone layout). `stepSwipe` decides tap, scroll or swipe; this only does what it says.
   * A scroll is never prevented: the hand row keeps its native sideways pan (`touch-action: pan-x`), and the
   * browser's own pointercancel ends the session when it takes the gesture.
   */
  const pressTouch = useCallback(
    (e: React.PointerEvent, onBegin: () => string[]) => {
      end();
      const pointerId = e.pointerId;
      let state: SwipeState = stepSwipe(
        { phase: "idle" },
        { type: "down", id: pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, primary: e.isPrimary },
      ).state;
      if (state.phase === "idle") return;
      let grabbed: string[] = [];
      let overNow = false;
      pos.current = { x: e.clientX, y: e.clientY - TOUCH_GHOST_LIFT_PX };

      // The ghost's anchor (the card's bottom edge) is what must reach the pile, not the fingertip.
      const hit = (x: number, y: number) => {
        const el = pileRef.current;
        return el ? isDrop({ x, y: y - TOUCH_GHOST_LIFT_PX, rect: el.getBoundingClientRect(), margin: PHONE_DROP_SLOP_PX }) : false;
      };
      const outsideColumn = (x: number) => {
        const col = document.querySelector("[data-table-col]");
        if (!col) return false;
        const r = col.getBoundingClientRect();
        return x < r.left || x > r.right;
      };
      /** `stillDown`: the finger is still on the glass (the click that follows comes with its release). */
      const run = (step: SwipeStep, ev: PointerEvent | null, stillDown: boolean) => {
        state = step.state;
        if (step.effect === "begin") {
          document.documentElement.classList.add("ft-dragging");
          document.body.style.userSelect = "none";
          window.getSelection()?.removeAllRanges();
          grabbed = onBegin();
          setDragging(true);
        }
        if ((step.effect === "begin" || step.effect === "drag") && ev) {
          ev.preventDefault();
          pos.current = { x: ev.clientX, y: ev.clientY - TOUCH_GHOST_LIFT_PX };
          moveGhost();
          const now = hit(ev.clientX, ev.clientY);
          if (now !== overNow) {
            overNow = now;
            setOver(now);
          }
        }
        if (step.effect === "drop" || step.effect === "end") {
          const ids = grabbed;
          end();
          if (step.swallow) swallowClick(stillDown, 400);
          if (step.effect === "drop") onDropRef.current(ids);
        } else if (state.phase === "idle") {
          end(); // a tap, or a cancel that never became a drag
        }
      };
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dragging = state.phase === "dragging";
        run(
          stepSwipe(state, {
            type: "move",
            id: pointerId,
            x: ev.clientX,
            y: ev.clientY,
            t: ev.timeStamp,
            over: dragging && hit(ev.clientX, ev.clientY),
            outside: dragging && outsideColumn(ev.clientX),
          }),
          ev,
          true,
        );
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        run(stepSwipe(state, { type: "up", id: pointerId, x: ev.clientX, y: ev.clientY, t: ev.timeStamp, over: hit(ev.clientX, ev.clientY) }), ev, false);
        end();
      };
      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        run(stepSwipe(state, { type: "cancel", id: pointerId }), ev, false);
        end();
      };
      const onBlur = () => {
        run(stepSwipe(state, { type: "cancel", id: pointerId }), null, false);
        end();
      };
      const onSuppress = (ev: Event) => ev.preventDefault();

      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onCancel);
      document.addEventListener("dragstart", onSuppress);
      document.addEventListener("contextmenu", onSuppress);
      window.addEventListener("blur", onBlur);
      cleanup.current = () => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onCancel);
        document.removeEventListener("dragstart", onSuppress);
        document.removeEventListener("contextmenu", onSuppress);
        window.removeEventListener("blur", onBlur);
        document.documentElement.classList.remove("ft-dragging");
        document.body.style.userSelect = "";
        cleanup.current = null;
        setDragging(false);
        setOver(false);
      };
    },
    [end, moveGhost],
  );

  /**
   * A press on a card. `onBegin` runs once, when the threshold is passed: the caller makes the grabbed card
   * the selection there (so ghost and Play label show it) and returns those ids. The session keeps them and
   * `onDrop(ids)` gets exactly them on a release over the pile: React state may not have caught up yet when
   * the pointer is released within a frame, so the drop never reads the selection back.
   */
  const press = useCallback(
    (e: React.PointerEvent, onBegin: () => string[]) => {
      if (!enabledRef.current) return;
      // The phone table drags with a finger, the desktop table with a mouse or pen (main button). A press of
      // the other kind stays a plain tap or click.
      if (modeRef.current === "phone") {
        if (e.pointerType === "touch") pressTouch(e, onBegin);
        return;
      }
      if (e.pointerType === "touch" || !e.isPrimary || e.button !== 0) return;
      end();
      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      let active = false;
      let grabbed: string[] = [];
      let overNow = false;
      pos.current = { x: startX, y: startY };

      const hit = (x: number, y: number) => {
        const el = pileRef.current;
        return el ? isDrop({ x, y, rect: el.getBoundingClientRect() }) : false;
      };
      let down = true;
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        // The release was missed (outside the window): no button is down, so end here. No click follows.
        if (ev.buttons === 0) {
          end();
          return;
        }
        if (!active) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD_PX) return;
          active = true;
          document.documentElement.classList.add("ft-dragging");
          document.body.style.userSelect = "none";
          window.getSelection()?.removeAllRanges();
          grabbed = onBegin();
          setDragging(true);
        }
        ev.preventDefault();
        pos.current = { x: ev.clientX, y: ev.clientY };
        moveGhost();
        const now = hit(ev.clientX, ev.clientY);
        if (now !== overNow) {
          overNow = now;
          setOver(now);
        }
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        down = false;
        const drop = active && hit(ev.clientX, ev.clientY);
        const wasActive = active;
        end();
        if (wasActive) swallowClick(false);
        if (drop) onDropRef.current(grabbed);
      };
      // A cancelled drag (button still down): the release that follows must not toggle the card under it.
      const cancel = () => {
        const wasActive = active;
        end();
        if (wasActive) swallowClick(down);
      };
      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        down = false;
        cancel();
      };
      const onBlur = () => cancel();
      // Capture phase on the window and defaultPrevented: the stage's own Escape (clear the selection) stands down.
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key !== "Escape") return;
        if (active) ev.preventDefault();
        cancel();
      };
      const onSuppress = (ev: Event) => ev.preventDefault();

      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onCancel);
      document.addEventListener("dragstart", onSuppress);
      document.addEventListener("selectstart", onSuppress);
      document.addEventListener("contextmenu", onBlur);
      window.addEventListener("blur", onBlur);
      window.addEventListener("keydown", onKey, true);
      cleanup.current = () => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onCancel);
        document.removeEventListener("dragstart", onSuppress);
        document.removeEventListener("selectstart", onSuppress);
        document.removeEventListener("contextmenu", onBlur);
        window.removeEventListener("blur", onBlur);
        window.removeEventListener("keydown", onKey, true);
        document.documentElement.classList.remove("ft-dragging");
        document.body.style.userSelect = "";
        cleanup.current = null;
        setDragging(false);
        setOver(false);
      };
    },
    [end, moveGhost, pressTouch],
  );

  // The turn ended, a sheet or pop-up opened, or the table unmounted: drop the session.
  useEffect(() => end, [enabled, end]);

  const on = dragging && enabled;
  return { dragging: on, over: on && over, press, setGhost, setPile };
}

/**
 * After a real drag no click may reach the card. `waitForUp`: the drag was cancelled while the button is still
 * down, so the click comes with the release that follows; the swallow then waits for that pointerup. It always
 * disarms itself: after one click, one macrotask after the release (a release elsewhere gives no click), or at
 * the next press, so it can never eat a later legitimate click.
 */
function swallowClick(waitForUp: boolean, graceMs = 0) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const disarm = () => {
    document.removeEventListener("click", stop, true);
    document.removeEventListener("pointerup", onUp, true);
    document.removeEventListener("pointerdown", disarm, true);
    if (timer !== undefined) clearTimeout(timer);
  };
  function stop(ev: Event) {
    // A keyboard activation (Enter, Space) has detail 0: never swallow it.
    if (ev instanceof MouseEvent && ev.detail === 0) {
      disarm();
      return;
    }
    ev.stopPropagation();
    ev.preventDefault();
    disarm();
  }
  function onUp() {
    timer = setTimeout(disarm, 0);
  }
  document.addEventListener("click", stop, true);
  // No keydown disarm: the Escape that cancels a drag would reach it in the same dispatch and
  // let the release click through. Keyboard clicks are spared by the detail check above, and the
  // pointerup / pointerdown paths below stop this staying armed.
  if (waitForUp) {
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointerdown", disarm, true);
  } else {
    // A finger's click can come a few tasks after the pointerup, so a touch drag keeps the swallow a little
    // longer (`graceMs`); the next press still disarms it, so a quick later tap is never eaten.
    timer = setTimeout(disarm, graceMs);
    if (graceMs > 0) document.addEventListener("pointerdown", disarm, true);
  }
}
