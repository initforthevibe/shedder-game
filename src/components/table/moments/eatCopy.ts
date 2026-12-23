import { copyText } from "@/lib/copy/clean";

/** Longest player name that still reads on one or two lines in the small toast at 320px wide. */
export const MISPLAY_NAME_MAX = 12;

/**
 * The toast the other players see when someone plays a wrong card: the sticker's own wording with
 * the name when the name is short enough, else the shorter "Wrong card, Name!".
 */
export function misplayToast(name: string, clean = false): string {
  const n = name.trim() || "Someone";
  return n.length <= MISPLAY_NAME_MAX ? copyText("toast.wrongCardNamed", clean, { name: n }) : `Wrong card, ${n}!`;
}
