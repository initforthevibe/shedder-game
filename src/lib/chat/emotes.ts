export type EmoteKey =
  | "laughing"
  | "crying"
  | "cringing"
  | "unimpressed"
  | "over-it"
  | "big-brain"
  | "pained-smile"
  | "guilty-dog"
  | "disappointed-harambe"
  | "surprised-pug"
  | "confused-guy"
  | "confused-girl"
  | "wtf"
  | "confused-obama"
  | "shocked-rogan"
  | "nodding-bale"
  | "cackling"
  | "boat-laugh"
  | "panda-rage"
  | "seething"
  | "peaceful-dog"
  | "youre-next";

export interface EmoteFile {
  file: string;
  source: string;
}

const SUPPLIED = "Supplied by Pascal 2026-11-13; origin not recorded";
/** The animated ones: supplied as GIFs, converted to 240px (short side) animated WebP, every frame and its timing kept. */
const GIF = (name: string) =>
  `Supplied by Pascal 2026-11-15 as ${name}.gif (origin not recorded); converted to animated WebP, short side 240px`;

/** The second batch of animated ones (2026-11-20): GIFs supplied the same way, converted the same way. */
const GIF2 = (name: string) =>
  `Supplied by Pascal 2026-11-20 as ${name}.gif (origin not recorded); converted to animated WebP, short side 240px (kept at its own size when smaller)`;

export interface EmoteDef {
  key: EmoteKey;
  label: string;
  /** One entry per image; `source` says where it came from so it can be swapped quickly. */
  files: EmoteFile[];
}

export const EMOTES: EmoteDef[] = [
  { key: "laughing", label: "Laughing", files: [{ file: "laughing.jpg", source: SUPPLIED }] },
  { key: "crying", label: "Crying", files: [{ file: "crying.jpg", source: SUPPLIED }] },
  { key: "cringing", label: "Cringing", files: [{ file: "cringing.jpg", source: SUPPLIED }] },
  { key: "unimpressed", label: "Unimpressed", files: [{ file: "unimpressed.jpg", source: SUPPLIED }] },
  { key: "over-it", label: "Over it", files: [{ file: "over-it.jpg", source: SUPPLIED }] },
  { key: "big-brain", label: "Big brain", files: [{ file: "big-brain.jpg", source: SUPPLIED }] },
  {
    key: "pained-smile",
    label: "Hiding the pain",
    files: [{ file: "pained-smile.jpg", source: "Supplied by Pascal 2026-11-13 as a screenshot; origin not recorded" }],
  },
  {
    key: "guilty-dog",
    label: "Caught in the act",
    files: [{ file: "guilty-dog.jpg", source: "Supplied by Pascal 2026-11-14 as a screenshot; origin not recorded" }],
  },
  {
    key: "disappointed-harambe",
    label: "Disappointed Harambe",
    files: [{ file: "disappointed-harambe.jpg", source: "Supplied by Pascal 2026-11-14 as an image file; origin not recorded" }],
  },
  { key: "surprised-pug", label: "Surprised pug", files: [{ file: "surprised-pug.webp", source: GIF("surprised-pug") }] },
  { key: "confused-guy", label: "Wait, what?", files: [{ file: "confused-guy.webp", source: GIF("confused-guy") }] },
  { key: "confused-girl", label: "Side-eye", files: [{ file: "confused-girl.webp", source: GIF("confused-girl") }] },
  { key: "wtf", label: "WTF", files: [{ file: "wtf.webp", source: GIF("wtf") }] },
  { key: "confused-obama", label: "Shrug", files: [{ file: "confused-obama.webp", source: GIF("confused-obama") }] },
  { key: "shocked-rogan", label: "Losing it", files: [{ file: "shocked-rogan.webp", source: GIF("shocked-rogan") }] },
  { key: "nodding-bale", label: "Nod of approval", files: [{ file: "nodding-bale.webp", source: GIF("nodding-bale") }] },
  { key: "cackling", label: "Cackling", files: [{ file: "cackling.webp", source: GIF2("Leonardo Dicaprio GIF by Bashar") }] },
  { key: "boat-laugh", label: "Living the dream", files: [{ file: "boat-laugh.webp", source: GIF2("Wolf Of Wall Street Party GIF by Jordan Belfort") }] },
  { key: "panda-rage", label: "Rage", files: [{ file: "panda-rage.webp", source: GIF2("The Office Rage GIF") }] },
  { key: "seething", label: "Seething", files: [{ file: "seething.webp", source: GIF2("Angry Jim Carrey GIF") }] },
  { key: "peaceful-dog", label: "Zen", files: [{ file: "peaceful-dog.webp", source: GIF2("giphy (dog in the sun)") }] },
  { key: "youre-next", label: "You're next", files: [{ file: "youre-next.webp", source: GIF2("giphy (1) (pointing)") }] },
];

const BY_KEY = new Map<string, EmoteDef>(EMOTES.map((e) => [e.key, e]));

/** True only for a known emote key and an integer variant index into its files. */
export function isValidEmote(key: unknown, variant: unknown): boolean {
  if (typeof key !== "string") return false;
  const def = BY_KEY.get(key);
  if (!def) return false;
  return (
    typeof variant === "number" &&
    Number.isInteger(variant) &&
    variant >= 0 &&
    variant < def.files.length
  );
}

/** Same-origin URL for one variant of an emote. */
export function emoteUrl(key: EmoteKey, variant: number): string {
  const def = BY_KEY.get(key);
  if (!def) throw new Error(`Unknown emote: ${key}`);
  return `/emotes/${def.files[variant].file}`;
}

/** Picks a variant index for an emote. `rand` is injectable for tests. */
export function pickVariant(key: EmoteKey, rand: () => number = Math.random): number {
  const def = BY_KEY.get(key);
  if (!def) throw new Error(`Unknown emote: ${key}`);
  return Math.floor(rand() * def.files.length);
}
