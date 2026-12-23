/**
 * The sound groups the player can switch separately (per device, see `soundPref.ts`).
 * - Reminders: the turn-start beep (your turn begins), the cricket (5 s left), the party blower (your own finish) and the shithead reveal,
 *   and the synthesized sounds that stand in for them when their file is not ready.
 * - Effects: boom, faaah, wow, swiper, click (opening a menu), nominate, correct, duck (a mystery card that was not valid), knock (a player announces their last card), tap (a card lands on the pile) and the last-card showdown sounds (drum roll,
 *   wrong-card sound and the trombone that stands in for it).
 * A fallback belongs to the group of the sound it stands in for. The confirmation blip of the
 * Sound switch follows only the master switch. A sound plays (and its file is fetched) only if
 * the master switch and its group's switch are on.
 */
export const SOUND_KINDS = [
  "cricket",
  "turnStart",
  "partyBlower",
  "partyCheer",
  "shithead",
  "fanfareStandIn",
  "tromboneStandIn",
  "boom",
  "faaah",
  "wow",
  "swiper",
  "click",
  "nominate",
  "correct",
  "duck",
  "eagle",
  "slapBell",
  "slapPenalty",
  "scratch",
  "rewind",
  "shuffle",
  "buzzer",
  "coins",
  "knock",
  "tap",
  "slam",
  "drumRoll",
  "wrongCard",
  "trombone",
  "blip",
] as const;
export type SoundKind = (typeof SOUND_KINDS)[number];
export type SoundGroup = "reminders" | "effects";

export const SOUND_GROUP: Record<SoundKind, SoundGroup | "master"> = {
  cricket: "reminders",
  turnStart: "reminders",
  partyBlower: "reminders",
  partyCheer: "reminders",
  shithead: "reminders",
  fanfareStandIn: "reminders",
  tromboneStandIn: "reminders",
  boom: "effects",
  faaah: "effects",
  wow: "effects",
  swiper: "effects",
  click: "effects",
  nominate: "effects",
  correct: "effects",
  duck: "effects",
  eagle: "effects",
  slapBell: "effects",
  slapPenalty: "effects",
  scratch: "effects",
  rewind: "effects",
  shuffle: "effects",
  buzzer: "effects",
  coins: "effects",
  knock: "effects",
  tap: "effects",
  slam: "effects",
  drumRoll: "effects",
  wrongCard: "effects",
  trombone: "effects",
  blip: "master",
};

export type SoundPrefs = { master: boolean; reminders: boolean; effects: boolean };

export function soundAllowed(kind: SoundKind, prefs: SoundPrefs): boolean {
  if (!prefs.master) return false;
  const g = SOUND_GROUP[kind];
  return g === "master" ? true : prefs[g];
}
