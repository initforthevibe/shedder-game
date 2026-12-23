import { type RenderableAvatarKey } from "@/lib/avatars";
import { mysteryTreatment, type MysteryTreatment } from "@/lib/avatarMystery";

/**
 * Dialogue scenes (DEV-825, spec 2026-11-21-dialogue-scenes-and-aceless-start-design.md): short linear
 * visual-novel beats (a portrait, a name tag, a text box, tap to go on). This file is data and pure
 * helpers only; `DialogueScene` (components/journey) plays a script.
 *
 * Shipped scripts: the prologue, Grandma's intro, the ten story beats between levels (`beat-1` to `beat-10`, DEV-906:
 * Grandma on the phone after the first pass of a level) and the `ending` after level 11 (DEV-1175). The copy is the
 * Studio's script v2 (`docs/studio/story-mode-script-v2.md`, approved by the owner 2026-12-01); change it there first.
 * `beats.ts` says which level each beat belongs to and whether a clip plays first. An id that has no script is not a
 * `SceneId`, so it can never play, be stored or be accepted by the server.
 *
 * "Grandma" is her own journey-only picture (key `grandma`, 2026-11-22; the Hippie, key `granny`, is now the Old Hippie).
 */

export interface SceneLine {
  /** The name on the tag. Ignored for narration (`avatar` null). */
  speaker: string;
  /** The speaker's picture, or null for narration (an italic line with no portrait and no tag). */
  avatar: RenderableAvatarKey | null;
  text: string;
  /** A small sticker over the name tag, e.g. "Grandma is calling" on the first line of a beat. */
  tag?: string;
}

/** The longest a line may be (a test checks it, like the level lines). */
export const MAX_LINE_CHARS = 140;

const GRANDMA_KEY: RenderableAvatarKey = "grandma";
const GRANDMA = "Grandma";
const STRANGER_KEY: RenderableAvatarKey = "incognito";
const STRANGER = "Friendly Stranger";
const HIPPIE_KEY: RenderableAvatarKey = "granny";
const HIPPIE = "Old Hippie";
/** The king without his mask, in the ending: the Friendly Stranger's face, blushing (journey-only picture, DEV-1175). */
const KING_KEY: RenderableAvatarKey = "king";
const KING = "The King";
/** The tag on the first line of every beat: Grandma rings you up between levels. */
export const PHONE_TAG = "Grandma is calling";

/** Grandma on the phone: the first line carries the "calling" tag, the rest are plain. */
function phone(...texts: string[]): SceneLine[] {
  return texts.map((text, i) =>
    i === 0
      ? { speaker: GRANDMA, avatar: GRANDMA_KEY, text, tag: PHONE_TAG }
      : { speaker: GRANDMA, avatar: GRANDMA_KEY, text },
  );
}

/** Several lines by one speaker. */
function says(
  speaker: string,
  avatar: RenderableAvatarKey,
  ...texts: string[]
): SceneLine[] {
  return texts.map((text) => ({ speaker, avatar, text }));
}

export const SCENES = {
  prologue: {
    lines: [
      {
        speaker: "",
        avatar: null,
        text: "Long ago, the four Aces of Grandma's favourite deck went missing. Nobody ever found out how.",
      },
      {
        speaker: "",
        avatar: null,
        text: "Now word has it they've turned up on the old road, each in the hands of a very tough player.",
      },
      {
        speaker: "",
        avatar: null,
        text: "The only way to get them back is to beat those players at their own tables, one game at a time.",
      },
    ],
  },
  "grandma-intro": {
    lines: [
      ...says(
        GRANDMA,
        GRANDMA_KEY,
        "Sit down, kid. This is my favourite deck, but it has no Aces. I lost them a long while ago.",
        "A very special person gave me these cards, so I never wanted another deck.",
        "Find my Aces for me, sweetie, and the deck is whole again.",
        "I'd go myself, but I'm too old for the road now. I partied far too hard when I was young.",
        "My knees are weak and my hearing is bad, so you'll be my legs and my ears. Speak up, dear.",
        "Now, the friendly passerby will join us for the game. Make room, dear.",
      ),
      {
        speaker: STRANGER,
        avatar: STRANGER_KEY,
        text: "Don't mind me. I'll be gone in a second. Those are some nice cards.",
      },
      {
        speaker: GRANDMA,
        avatar: GRANDMA_KEY,
        text: "Nice scarf? Why, thank you, dear. I knitted it myself.",
      },
    ],
  },
  "beat-1": {
    lines: phone(
      "Oh no, my cards! That stranger took my whole box and ran off.",
      "Please, sweetie, get my box back, and find my Aces while you're at it. The whole deck, home again.",
      "First stop: the Festival Field. I went every summer when I was young, so someone there may know something.",
      "You found what he dropped? A little gold crown, real gold too. Keep it safe and ask around, dear.",
    ),
  },
  "beat-2": {
    lines: [
      ...phone(
        "You survived the festival! Was it loud? I could not tell, I never could.",
      ),
      {
        speaker: HIPPIE,
        avatar: HIPPIE_KEY,
        text: "Gimme that phone! Hey, legend! Remember winning the band's tour bus at cards and driving it home backwards?",
      },
      ...says(
        GRANDMA,
        GRANDMA_KEY,
        "Ha! Somebody told me something important at that festival once. Never caught a word of it.",
        "The crown smells of the sea, you say? Then try the Harbour Tavern next, dear.",
      ),
    ],
  },
  "beat-3": {
    lines: phone(
      "Bill still keeps my stool warm? That old sea dog.",
      "He bit your little crown? Real gold, he says. Somebody out there tips big, sweetie.",
      "And a flat cap paid for my drinks one whole summer, way back? Lots of folks bought me drinks, dear!",
      "Now the basement LAN party. Ask for the one with the mirror.",
    ),
  },
  "beat-4": {
    lines: phone(
      "The Captain always was a poet. Off you go to the Disco Inferno.",
      "Glitter holds one of my Aces, and she does not give anything away.",
    ),
  },
  "beat-5": {
    lines: phone(
      "One Ace back, the clubs! Of course Glitter had the clubs. She practically lived in them.",
      "Now find some calm in the Zen garden. Harambe has the next one.",
    ),
  },
  "beat-6": {
    lines: phone(
      "The hearts, safe with you. Harambe was always the gentle one.",
      "It was never about the cards, you know. It's who gave them to me. Oh, never mind me, dear.",
      "Up to the space station next. Wear something warm.",
    ),
  },
  "beat-7": {
    lines: phone(
      "Cosmo still says he won that zero-g game? I let him. I had two jokers up my space suit sleeve, sweetie.",
      "The Card Shark is next. Count nothing, trust nobody.",
    ),
  },
  "beat-8": {
    lines: phone(
      "The diamonds! Three Aces in your pocket. And someone left the Shark a gold tip? Big spenders everywhere, dear.",
      'He called your crown a big tipper\'s trinket. "No costume piece," he said. He would know.',
      "Only the Reaper has the last one. He never beat me, but he never lost to me either. Be careful.",
    ),
  },
  "beat-9": {
    lines: phone(
      "My lucky spades! All four Aces in your pocket, sweetie.",
      "The Reaper saw a flat cap slip out the back? And he liked your crown? Good taste, whoever dropped it.",
      "The Aces open the castle gate, but the Jester keeps the royal seal. Go and charm him, dear.",
    ),
  },
  "beat-10": {
    lines: phone(
      "You have the royal seal! Whoever is behind this, he has my cards.",
      "Hold your head high, dear. Whoever he is, you can beat him.",
      "And speak up in that castle, sweetie. Royals always mumble.",
    ),
  },
  // The finale (DEV-1175) is three scenes, so clips can sit between the parts of the script (a beat plays its clip
  // before its text): `ending` (part A, the throne room), `ending-home` (clip C7, then part B, Grandma's kitchen) and
  // `ending-cardnight` (clip C8, then the final line). Brief: docs/studio/briefs/2026-12-01-ending-clip.md.
  ending: {
    lines: [
      {
        speaker: "",
        avatar: null,
        text: "The royal mask clatters to the floor. Underneath sits a very red king with a very familiar face.",
      },
      ...says(
        KING,
        KING_KEY,
        "Yes, the stranger was me. I took her Aces long ago and hid them with her old friends, hoping she'd come looking.",
        "She never did. So I borrowed the whole box. It was the only way I knew to ask her over.",
        'I told her once, at the festival, right by the speakers. She smiled and said "What?"',
      ),
    ],
  },
  // Until clip C7 ships, its first line stands in for it (the box handed back, the Aces and the crown clicking home,
  // the walk back to the kitchen); drop that line when C7 is wired in as the beat's video.
  "ending-home": {
    lines: [
      {
        speaker: "",
        avatar: null,
        text: "The king hands back the golden box. The Aces slide into the deck, the little crown clicks into the lid. Home!",
      },
      {
        speaker: GRANDMA,
        avatar: GRANDMA_KEY,
        text: "There you are, sweetie. My box! And who's this, hiding behind it in that fancy jacket?",
      },
      {
        speaker: KING,
        avatar: KING_KEY,
        text: "I said it once by the speakers, so I'll say it loud now: I love you. I always have.",
      },
      ...says(
        GRANDMA,
        GRANDMA_KEY,
        "Fifty years and a heist to say it twice, you old fool? I heard you this time. I love you too.",
        "Now pull up a chair and deal me in. Card night starts now, and nobody leaves early.",
      ),
      {
        speaker: HIPPIE,
        avatar: HIPPIE_KEY,
        text: "Fifty years, man! I could've told you she can't hear a thing by those speakers.",
      },
    ],
  },
  "ending-cardnight": {
    lines: [
      {
        speaker: "",
        avatar: null,
        text: "The king got a seat at card night every week after that. The End. Shuffle again?",
      },
    ],
  },
} as const satisfies Record<string, { lines: readonly SceneLine[] }>;

export type SceneId = keyof typeof SCENES;

/** Every scene id, in story order. */
export const SCENE_IDS = Object.keys(SCENES) as SceneId[];

/** The longest an id may be on the wire and in the database (migration 0040 allows 64). */
export const MAX_SCENE_ID_LENGTH = 64;

export function isSceneId(value: unknown): value is SceneId {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(SCENES, value)
  );
}

export function linesOf(id: SceneId): readonly SceneLine[] {
  return SCENES[id].lines;
}

/** The events that can start a scene. */
export type SceneTrigger =
  /** /journey opened; `hasProgress` is whether the player has beaten any level (on the device or the account). */
  | { kind: "journey-open"; hasProgress: boolean }
  /** A level's sheet is being opened. */
  | { kind: "level-open"; level: number };

/**
 * Which scene, if any, an event calls for, before looking at what was seen. One scene per trigger. The
 * prologue is never offered to a player who already has progress.
 */
export function sceneFor(trigger: SceneTrigger): SceneId | null {
  if (trigger.kind === "journey-open")
    return trigger.hasProgress ? null : "prologue";
  if (trigger.kind === "level-open")
    return trigger.level === 1 ? "grandma-intro" : null;
  return null;
}

/** The first of `ids` that was not seen yet (story order as given), or null. A seen scene never replays by itself. */
export function nextUnseen(
  ids: readonly SceneId[],
  seen: ReadonlySet<string>,
): SceneId | null {
  for (const id of ids) if (!seen.has(id)) return id;
  return null;
}

/** The scene to play for an event now: the trigger's scene when it was not seen yet. */
export function sceneToPlay(
  trigger: SceneTrigger,
  seen: ReadonlySet<string>,
): SceneId | null {
  const id = sceneFor(trigger);
  return id ? nextUnseen([id], seen) : null;
}

export interface LineLook extends MysteryTreatment {
  /** The picture, or null for narration. */
  avatar: RenderableAvatarKey | null;
}

/**
 * How a line's speaker is drawn to a viewer who owns `unlocked`: the same mystery rule as the level sheet
 * (a premium character the viewer has not unlocked is a blurred "???"). Narration has no picture.
 */
export function lineLook(
  line: SceneLine,
  unlocked: ReadonlySet<string>,
): LineLook {
  if (line.avatar === null)
    return {
      avatar: null,
      mystery: false,
      name: "",
      alt: "",
      rarity: "starter",
    };
  return {
    avatar: line.avatar,
    ...mysteryTreatment(line.avatar, line.speaker, unlocked),
  };
}
