import { STARTER_AVATARS, type AvatarKey, type RenderableAvatarKey } from "@/lib/avatars";

/**
 * The practice bots: every character, under its own fixed name in its own picture (`STARTER_AVATARS`: the twelve and R2-P2; locked characters never play).
 * Each practice game seats one to three of them (the player's pick, DEV-1257; three by default),
 * picked at random among the characters you are not wearing, in random seat order.
 */
export const PRACTICE_BOT_ROSTER: readonly { name: string; avatar: AvatarKey }[] = STARTER_AVATARS.map((a) => ({
  name: a.name,
  avatar: a.key,
}));

/**
 * How much each character talks with emotes (DEV-590): a multiplier on every chance to react and
 * on how often a bot chatters on its own. 1 is the base; unlisted characters use 1.
 */
export const BOT_TALKATIVENESS: Partial<Record<AvatarKey, number>> = {
  punk: 1.5,
  chicken: 1.4,
  tweaker: 1.3,
  disco: 1.2,
  frog: 1.1,
  granny: 0.7,
  dove: 0.7,
  oldman: 0.5,
};

export const talkativenessOf = (avatar: string): number => BOT_TALKATIVENESS[avatar as AvatarKey] ?? 1;

/** Seat ids. They belong to the seat, not the bot: the engine, bot scheduler and tax use them. */
export const PRACTICE_YOU_ID = "you";
export const PRACTICE_BOT_IDS = ["bot-1", "bot-2", "bot-3"] as const;

/** How many bots a practice table seats (DEV-1257): the player picks 1, 2 or 3 in the setup. */
export type PracticeOpponents = 1 | 2 | 3;
export const PRACTICE_OPPONENT_OPTIONS: readonly PracticeOpponents[] = [1, 2, 3];
export const DEFAULT_PRACTICE_OPPONENTS: PracticeOpponents = 3;

/** The seat ids of the first `n` bots: bot-1 .. bot-n. */
export const practiceBotIds = (n: PracticeOpponents): readonly string[] => PRACTICE_BOT_IDS.slice(0, n);

/** `avatar` is a character key, or for a signed-in player their own shown picture (an approved upload). */
export type PracticeSeat = { profile_id: string; display_name: string; avatar: RenderableAvatarKey | string };

type Rand = () => number;

/** In-place partial Fisher-Yates: the first `n` entries become a uniform random ordered pick. */
function pickInPlace<T>(pool: T[], n: number, rand: Rand): T[] {
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rand() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

/**
 * The practice seats: you, then bot-1..bot-n (`opts.opponents`, 3 when left out).
 *
 * With no `previous` table (a new sitting) everything is drawn fresh. For Play again pass the
 * previous table and the seat ids the next round needs to keep (the previous shithead, who
 * wears the mascot, and with the losers' tax the winner too): you and the kept bots stay in
 * their seats with their pictures, and the free seats get bots drawn fresh from the rest of
 * the roster, and the table keeps its size. Pure; the random source is injectable.
 */
export function drawPracticeTable(
  rand: Rand = Math.random,
  carry?: { previous: readonly PracticeSeat[]; keep: readonly (string | null | undefined)[] },
  /** `you`: the signed-in player's own picture. Signed out (or not loaded yet) a character is drawn at random. */
  opts?: { you?: string | null; opponents?: PracticeOpponents },
): PracticeSeat[] {
  const prev = carry?.previous ?? [];
  // Play again keeps the table's size; a new sitting takes the player's pick.
  const botIds = practiceBotIds(
    carry ? (Math.min(3, Math.max(1, prev.length - 1)) as PracticeOpponents) : (opts?.opponents ?? DEFAULT_PRACTICE_OPPONENTS),
  );
  const keepIds = new Set(carry?.keep ?? []);
  const kept = new Map<string, PracticeSeat>();
  for (const s of prev) {
    if (botIds.includes(s.profile_id) && keepIds.has(s.profile_id)) {
      kept.set(s.profile_id, s);
    }
  }

  // You keep your picture for the whole sitting. A signed-in player wears their own; otherwise a
  // new sitting draws any character.
  const prevYou = prev.find((s) => s.profile_id === PRACTICE_YOU_ID);
  const youAvatar =
    prevYou?.avatar ?? opts?.you ?? pickInPlace(STARTER_AVATARS.map((a) => a.key), 1, rand)[0];

  // Bots are characters: never the one you wear, never one already kept at the table.
  const taken = new Set<string>([youAvatar, ...[...kept.values()].map((s) => s.avatar)]);
  const freeSeats = botIds.filter((id) => !kept.has(id));
  const drawn = pickInPlace(
    PRACTICE_BOT_ROSTER.filter((b) => !taken.has(b.avatar)),
    freeSeats.length,
    rand,
  );

  const seats: PracticeSeat[] = [{ profile_id: PRACTICE_YOU_ID, display_name: "You", avatar: youAvatar }];
  let d = 0;
  for (const id of botIds) {
    const k = kept.get(id);
    if (k) {
      seats.push(k);
      continue;
    }
    const bot = drawn[d++];
    seats.push({ profile_id: id, display_name: bot.name, avatar: bot.avatar });
  }
  return seats;
}
