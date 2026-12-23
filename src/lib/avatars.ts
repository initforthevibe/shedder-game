import { cleanCharacterName } from "@/lib/copy/clean";
export type AvatarKey =
  | "gorilla"
  | "sailor"
  | "oldman"
  | "marnie"
  | "chicken"
  | "dove"
  | "neckbeard"
  | "granny"
  | "disco"
  | "punk"
  | "frog"
  | "tweaker"
  | "r2p2"
  | "champ"
  | "plunger"
  | "cardshark"
  | "reaper"
  | "lordshithead"
  | "goose";

/**
 * The pickable characters, each with its own fixed name (owner's choice 2026-11-15). The name is
 * the character's, not the player's: the picker shows it, and a practice bot is a character, so
 * it always plays under this name in this picture. A player's own display name stays theirs.
 * The first twelve are the originals, then R2-P2 (a starter), then the six unlockables (DEV-595):
 * the two monthly characters, the three legendaries and the mythic Golden Goose. The unlockables
 * are LOCKED_AVATAR_KEYS: only the server, after checking the unlock, may store one (migration 0034).
 */
export const AVATARS: { key: AvatarKey; name: string }[] = [
  { key: "gorilla", name: "Harambe" },
  { key: "sailor", name: "Barnacle Bill" },
  { key: "oldman", name: "Old fart" },
  { key: "marnie", name: "Marnie" },
  { key: "chicken", name: "Gobble Gobble" },
  { key: "dove", name: "Real Bird" },
  { key: "neckbeard", name: "Captain Neckbeard" },
  { key: "granny", name: "Old Hippie" },
  { key: "disco", name: "Glitter" },
  { key: "punk", name: "Punk" },
  { key: "frog", name: "Ribbit" },
  { key: "tweaker", name: "Tweaker" },
  { key: "r2p2", name: "R2-P2" },
  { key: "champ", name: "The Champ" },
  { key: "plunger", name: "Sir Plunger" },
  { key: "cardshark", name: "Card Shark" },
  { key: "reaper", name: "The Reaper" },
  { key: "lordshithead", name: "Lord Shithead" },
  { key: "goose", name: "The Golden Goose" },
];

/**
 * Keys a player earns instead of picking freely (DEV-595). Migration 0034 refuses a browser
 * session that writes one of these to profiles.avatar; the list there must equal this one.
 */
export const LOCKED_AVATAR_KEYS = ["champ", "plunger", "cardshark", "reaper", "lordshithead", "goose"] as const;
export type LockedAvatarKey = (typeof LOCKED_AVATAR_KEYS)[number];
const LOCKED: ReadonlySet<string> = new Set(LOCKED_AVATAR_KEYS);

/** True for a character that has to be unlocked first. Set lookup, so prototype names are rejected. */
export function isLockedAvatarKey(value: unknown): value is LockedAvatarKey {
  return typeof value === "string" && LOCKED.has(value);
}

/** The original twelve: what a new account may be dealt at random (`random_avatar_key()` in SQL). */
export const CLASSIC_AVATARS = AVATARS.slice(0, 12);

/** Everyone may pick these: the twelve and R2-P2. */
export const STARTER_AVATARS = AVATARS.filter((a) => !LOCKED.has(a.key));

/**
 * Pictures that only journey bots wear (DEV-595): never in the picker, never stored in
 * profiles.avatar, but `Avatar` draws `/avatars/<key>.webp` for them.
 */
export const JOURNEY_ONLY_AVATARS = ["dancer1", "dancer2", "cosmo", "jester", "incognito", "grandma", "king"] as const;
export type JourneyOnlyAvatarKey = (typeof JOURNEY_ONLY_AVATARS)[number];
const JOURNEY_ONLY: ReadonlySet<string> = new Set(JOURNEY_ONLY_AVATARS);

/** A key that has a picture file: a pickable character or a journey-only one. */
export type RenderableAvatarKey = AvatarKey | JourneyOnlyAvatarKey;

/** True for any key with an image under /avatars: pickable or journey-only. Never for the mascot or uploads. */
export function isRenderableAvatarKey(value: unknown): value is RenderableAvatarKey {
  return isAvatarKey(value) || (typeof value === "string" && JOURNEY_ONLY.has(value));
}

export type AvatarRarity = "starter" | "monthly" | "legendary" | "mythic";

const RARITY: Record<string, AvatarRarity> = {
  champ: "monthly",
  plunger: "monthly",
  cardshark: "legendary",
  reaper: "legendary",
  lordshithead: "legendary",
  goose: "mythic",
};

/**
 * How rare a picture is, from its key alone: monthly characters wear a silver ring, legendary a gold
 * one, the mythic an animated gold one (DEV-595). Anything that is not a key (an upload, the
 * mascot, a legacy symbol, a journey-only picture) is "starter": no ring. Own-property lookup, so
 * `constructor` and friends are starters too.
 */
export function avatarRarity(value: string | null | undefined): AvatarRarity {
  if (typeof value !== "string") return "starter";
  return Object.prototype.hasOwnProperty.call(RARITY, value) ? RARITY[value] : "starter";
}

/** The fixed name of a character, or null for anything that is not one (mascot, legacy symbols). */
export function characterName(key: string, clean: boolean = false): string | null {
  const name = AVATARS.find((a) => a.key === key)?.name ?? null;
  // Clean copy (DEV-597): "Old fart" is "Old Gramps" and "Lord Shithead" "Lord Shed" in the Shedder wrapper.
  // Display only; the key, and so the stored picture, never changes.
  return name === null ? null : cleanCharacterName(name, clean);
}

/** The house mascot. Shown as an avatar but never offered for picking. */
export const MASCOT_KEY = "shithead";

const PICKABLE: ReadonlySet<string> = new Set(AVATARS.map((a) => a.key));

/** True only for the pickable keys. Set lookup, so prototype names are rejected. */
export function isAvatarKey(value: unknown): value is AvatarKey {
  return typeof value === "string" && PICKABLE.has(value);
}

/**
 * An approved uploaded picture travels as one string in the place of the key (DEV-449):
 * `upload:<profile id>/<token>`, both UUIDs. Only server code builds it (`shownAvatar`); the shape
 * is checked again wherever it is turned into a URL, so a hostile chat payload cannot point an
 * image anywhere else.
 */
export const UPLOAD_AVATAR_PREFIX = "upload:";
const UPLOAD_AVATAR_RE =
  /^upload:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

export function uploadAvatarValue(profileId: string, token: string): string {
  return `${UPLOAD_AVATAR_PREFIX}${profileId}/${token}`;
}

/** The profile id and token of an upload value, or null for anything else. */
export function parseUploadAvatar(value: unknown): { profileId: string; token: string } | null {
  if (typeof value !== "string") return null;
  const m = UPLOAD_AVATAR_RE.exec(value);
  return m ? { profileId: m[1], token: m[2] } : null;
}

/** Public URL of an approved file in the avatar-approved bucket, or null without a Supabase URL. */
export function approvedUploadUrl(profileId: string, token: string, base = process.env.NEXT_PUBLIC_SUPABASE_URL): string | null {
  if (!base) return null;
  return `${base.replace(/\/+$/, "")}/storage/v1/object/public/avatar-approved/${profileId}/${token}.webp`;
}

/**
 * The picture others see for a profile row: the approved upload when there is one, else the key
 * (or whatever is stored). The only place that decides this. Pending and rejected uploads are
 * never shown to others.
 */
export function shownAvatar(row: {
  id: string;
  avatar?: string | null;
  avatar_upload_status?: string | null;
  avatar_upload_token?: string | null;
}): string | null {
  if (row.avatar_upload_status === "approved" && row.avatar_upload_token) {
    const value = uploadAvatarValue(row.id, row.avatar_upload_token);
    if (parseUploadAvatar(value)) return value;
  }
  return row.avatar ?? null;
}

/** Image URL for a key with a picture, the mascot or an approved upload; null for anything else (legacy symbols, empty). */
export function avatarUrl(value: string): string | null {
  if (value === MASCOT_KEY) return "/mascot/one-curl.webp";
  if (isRenderableAvatarKey(value)) return `/avatars/${value}.webp`;
  const up = parseUploadAvatar(value);
  if (up) return approvedUploadUrl(up.profileId, up.token);
  return null;
}

/** Uniformly random key of the original twelve (the SQL default does the same). Never the mascot, never a locked one. */
export function randomAvatarKey(rand: () => number = Math.random): AvatarKey {
  return CLASSIC_AVATARS[Math.floor(rand() * CLASSIC_AVATARS.length)].key;
}

/**
 * `count` different random keys of the original twelve (partial Fisher-Yates over a copy of the roster).
 * Clamps: a `count` above the number of avatars returns all of them; below 1 returns none.
 * Never includes the mascot.
 */
export function distinctAvatarKeys(count: number, rand: () => number = Math.random): AvatarKey[] {
  const pool = CLASSIC_AVATARS.map((a) => a.key);
  const n = Math.max(0, Math.min(Math.floor(count), pool.length));
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rand() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

/**
 * The last id of a finished-game order: the loser, i.e. the shithead.
 * Takes untrusted JSON from the database; anything but an array of at least
 * two non-empty strings yields null.
 */
export function lastShithead(finishedOrder: unknown): string | null {
  if (!Array.isArray(finishedOrder) || finishedOrder.length < 2) return null;
  if (!finishedOrder.every((id) => typeof id === "string" && id.length > 0)) return null;
  return finishedOrder[finishedOrder.length - 1] as string;
}

/**
 * Who wears the mascot at the table. A finished game with a usable order hands it
 * to the loser; at any other time the previous round's loser keeps it.
 */
export function mascotHolder(input: {
  phase: string;
  finishedOrder: readonly string[] | null | undefined;
  previousHolderId: string | null | undefined;
}): string | null {
  if (input.phase === "finished") {
    const loser = lastShithead(input.finishedOrder);
    if (loser) return loser;
  }
  return input.previousHolderId ?? null;
}

/**
 * A new array in which the holder's avatar is the mascot. Other entries are returned
 * as-is. The avatar may be null or missing on the input (profiles can lack one).
 */
export function withMascot<T extends { profile_id: string; avatar?: string | null }>(
  players: readonly T[],
  holderId: string | null | undefined,
): T[] {
  return players.map((p) =>
    holderId && p.profile_id === holderId ? { ...p, avatar: MASCOT_KEY } : p,
  );
}

/** The mascot when owner and holder are the same non-empty id, else the given avatar (or null). */
export function displayAvatar(
  ownerId: string | null | undefined,
  avatar: string | null | undefined,
  holderId: string | null | undefined,
): string | null {
  return ownerId && holderId && ownerId === holderId ? MASCOT_KEY : (avatar ?? null);
}
