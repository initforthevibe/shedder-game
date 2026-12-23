/**
 * The camera of the Story Mode map window (DEV-894, spec `2026-11-23-story-map-window-design.md`): the
 * window is a fixed rounded box and the big map slides under it so the focus (your picture) stays in the
 * middle. Pure, no React, no DOM.
 */

/**
 * How far to move the map (px, 0 or negative: the map slides up) so a point `focusYPct` percent down
 * the map sits in the middle of a window `viewportH` px tall, for a map drawn `mapH` px tall. Clamped so
 * the window never shows beyond the top or bottom edge; 0 when the map fits or nothing is measured yet.
 */
export function cameraOffset(focusYPct: number, viewportH: number, mapH: number): number {
  if (viewportH <= 0 || mapH <= 0 || mapH <= viewportH) return 0;
  const pct = Math.min(100, Math.max(0, focusYPct));
  const want = viewportH / 2 - (pct / 100) * mapH;
  const lowest = viewportH - mapH;
  const out = Math.min(0, Math.max(lowest, want));
  // Avoid -0 so tests and style strings read cleanly.
  return out === 0 ? 0 : out;
}
