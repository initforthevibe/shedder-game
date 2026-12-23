import type { GameEvent } from "@/engine/types";
import type { EmoteKey } from "@/lib/chat/emotes";
import { BURN_MOMENT_MS } from "@/components/table/moments/burnMoment";
import { SEAT_REACTION_MS } from "./seatReaction";

/**
 * Practice bots reacting with emotes (DEV-590). Pure: the table passes in the event batch, the
 * seats and a random source, and gets back reactions to show; timers, state and display live in
 * `useBotEmotes` and `GameTableView`. Practice only, live games never import this.
 */

export type Rand = () => number;

export type BotTrigger =
  | "jokerHit"
  | "eat"
  | "nominated"
  | "jokerThrow"
  | "burn"
  | "out"
  | "tease"
  | "idle";

/** Every number that tunes how chatty the bots are. */
export const BOT_EMOTE = {
  /** Chance a bot reacts, before its character's talkativeness multiplier. */
  chance: {
    jokerHit: 0.7,
    eat: 0.7,
    nominated: 0.5,
    jokerThrow: 0.6,
    burn: 0.4,
    out: 0.6,
    /** The human ate the pile: one random bot may tease. */
    tease: 0.25,
  },
  /** A pile of this many cards or fewer is a small loss: the eat chance is scaled down. */
  smallPile: 2,
  smallPileFactor: 0.6,
  /** A reaction is shown this long after its batch, so it reads as a reaction. */
  delayMs: { min: 400, max: 1400 },
  /** One bot is silent for this long after one of its own emotes. */
  botCooldownMs: 8000,
  /** At most this many bot reactions on screen at once, and this long between two starting. */
  maxVisible: 2,
  minGapMs: 1500,
  /** Idle chatter: each bot speaks up on its own once per interval, at most. */
  idleIntervalMs: { min: 25000, max: 60000 },
  /** How often the idle check runs. */
  idleCheckMs: 4000,
  idleDelayMs: { min: 200, max: 800 },
  /** A chance is never certain, whatever the multiplier. */
  chanceCap: 0.95,
} as const;

/** Which emotes (by id in the catalogue) fit which situation. */
export const BOT_EMOTE_SETS: Record<BotTrigger, readonly EmoteKey[]> = {
  eat: ["crying", "cringing", "pained-smile", "disappointed-harambe", "shocked-rogan", "wtf"],
  jokerHit: ["wtf", "shocked-rogan", "unimpressed", "disappointed-harambe", "over-it"],
  nominated: ["confused-guy", "surprised-pug", "pained-smile", "guilty-dog"],
  jokerThrow: ["laughing", "big-brain", "nodding-bale", "guilty-dog"],
  burn: ["big-brain", "nodding-bale", "laughing"],
  out: ["laughing", "nodding-bale", "big-brain"],
  tease: ["laughing", "unimpressed", "confused-girl"],
  idle: ["confused-girl", "confused-obama", "unimpressed", "over-it", "nodding-bale", "laughing", "big-brain", "surprised-pug"],
};

/** A bot at the table: its seat index, its seat id and how talkative its character is. */
export interface BotSeat {
  seat: number;
  id: string;
  talkativeness: number;
}

export interface BotEmote {
  /** Seat id of the bot (the key the table's seat reactions use). */
  id: string;
  seat: number;
  emote: EmoteKey;
  trigger: BotTrigger;
  delayMs: number;
}

const pick = <T,>(items: readonly T[], rand: Rand): T => items[Math.floor(rand() * items.length)];
const between = (r: { min: number; max: number }, rand: Rand) => r.min + rand() * (r.max - r.min);
const chanceFor = (base: number, talk: number) => Math.min(BOT_EMOTE.chanceCap, base * talk);

function candidate(bot: BotSeat, trigger: BotTrigger, rand: Rand, factor = 1): BotEmote | null {
  const base = trigger === "idle" ? 1 : BOT_EMOTE.chance[trigger];
  if (rand() >= chanceFor(base * factor, bot.talkativeness)) return null;
  return {
    id: bot.id,
    seat: bot.seat,
    emote: pick(BOT_EMOTE_SETS[trigger], rand),
    trigger,
    delayMs: Math.round(between(BOT_EMOTE.delayMs, rand)),
  };
}

/**
 * What the bots want to say about one event batch, in priority order (a bot's first wish wins,
 * the rest of its wishes are dropped). Chances are rolled here; the guard rails (`admit`) and the
 * state of the table at show time decide whether it is shown.
 */
export function reactionsForBatch(
  events: readonly GameEvent[],
  bots: readonly BotSeat[],
  humanSeat: number,
  rand: Rand,
): BotEmote[] {
  const botAt = (seat: number) => bots.find((b) => b.seat === seat);
  const out: BotEmote[] = [];
  const taken = new Set<number>();
  const want = (seat: number, trigger: BotTrigger, factor = 1) => {
    const bot = botAt(seat);
    if (!bot || taken.has(seat)) return;
    // The roll is spent either way, so a bot that said no does not get a second try this batch.
    taken.add(seat);
    const c = candidate(bot, trigger, rand, factor);
    if (c) out.push(c);
  };

  // Priority: hit by a joker, ate the pile, nominated, threw a joker, burned, went out, tease.
  for (const e of events) {
    if (e.type === "JOKER_EATEN") want(e.victimSeat, "jokerHit");
    else if (e.type === "JOKER_THROWN") want(e.targetSeat, "jokerHit");
  }
  const eaten: { seat: number; count: number }[] = [];
  for (const e of events) {
    if (e.type === "PICKED_UP" || e.type === "MISPLAY_EATEN") eaten.push({ seat: e.seat, count: e.count });
    else if (e.type === "BLIND_FLIP_FAILED") eaten.push({ seat: e.seat, count: 3 });
  }
  for (const m of eaten) {
    want(m.seat, "eat", m.count <= BOT_EMOTE.smallPile ? BOT_EMOTE.smallPileFactor : 1);
  }
  for (const e of events) if (e.type === "NOMINATED") want(e.targetSeat, "nominated");
  for (const e of events) {
    if (e.type === "JOKER_THROWN" || e.type === "JOKER_COUNTERED") want(e.bySeat, "jokerThrow");
  }
  // A burn holds the table for the burn moment, so the bot reacts once it is over.
  const burnStart = out.length;
  for (const e of events) if (e.type === "PILE_BURNED") want(e.bySeat, "burn");
  for (const c of out.slice(burnStart)) c.delayMs += BURN_MOMENT_MS;
  for (const e of events) if (e.type === "PLAYER_OUT") want(e.seat, "out");

  // The human ate the pile: one random bot (not one that already has something to say) may tease.
  const humanAte =
    eaten.some((m) => m.seat === humanSeat) ||
    events.some((e) => e.type === "JOKER_EATEN" && e.victimSeat === humanSeat);
  if (humanAte) {
    const free = bots.filter((b) => !taken.has(b.seat));
    if (free.length > 0) want(pick(free, rand).seat, "tease");
  }
  return out;
}

/** What the guard rails remember: when reactions start and when each bot may chatter again. */
export interface BotEmoteMemory {
  /** Start times of accepted reactions (including ones still waiting for their delay). */
  fires: { id: string; at: number }[];
  /** When each bot may next chatter on its own. */
  nextIdleAt: Record<string, number>;
}

export function newBotEmoteMemory(bots: readonly BotSeat[], now: number, rand: Rand): BotEmoteMemory {
  const nextIdleAt: Record<string, number> = {};
  for (const b of bots) nextIdleAt[b.id] = now + between(BOT_EMOTE.idleIntervalMs, rand) / b.talkativeness;
  return { fires: [], nextIdleAt };
}

/**
 * The guard rails. A reaction that would start at `now + delayMs` is admitted only when its bot
 * has been quiet for the cooldown, fewer than `maxVisible` reactions would be on screen at that
 * moment and no other reaction starts within `minGapMs` of it. Returns the admitted ones and the
 * new memory.
 */
export function admit(
  wishes: readonly BotEmote[],
  memory: BotEmoteMemory,
  now: number,
): { shown: BotEmote[]; memory: BotEmoteMemory } {
  let fires = memory.fires.filter((f) => f.at > now - BOT_EMOTE.botCooldownMs - SEAT_REACTION_MS);
  const shown: BotEmote[] = [];
  for (const w of wishes) {
    const at = now + w.delayMs;
    const botBusy = fires.some((f) => f.id === w.id && Math.abs(at - f.at) < BOT_EMOTE.botCooldownMs);
    const visible = fires.filter((f) => f.at <= at && f.at > at - SEAT_REACTION_MS).length;
    const tooClose = fires.some((f) => Math.abs(at - f.at) < BOT_EMOTE.minGapMs);
    if (botBusy || visible >= BOT_EMOTE.maxVisible || tooClose) continue;
    fires = [...fires, { id: w.id, at }];
    shown.push(w);
  }
  return { shown, memory: { ...memory, fires } };
}

/** What the table looks like when a reaction is about to show. */
export interface TableMoment {
  /** Game phase of the view; null when there is no view. */
  phase: string | null;
  showdown: boolean;
  burn: boolean;
  /** A held view (the outcome of a flip is being kept back). */
  holding: boolean;
}

/** False while a showdown, a burn moment, a held view or game over has the table. */
export function mayReact(t: TableMoment): boolean {
  return t.phase !== null && t.phase !== "finished" && !t.showdown && !t.burn && !t.holding;
}

/**
 * Idle chatter: bots that are due may say something on their own, but only in the plain turn
 * phase, on their own turn or yours, with no interrupt open. A bot that is due rolls once and gets
 * a new random due time either way; a bot whose moment has not come stays due.
 */
export function idleReactions(args: {
  bots: readonly BotSeat[];
  memory: BotEmoteMemory;
  now: number;
  rand: Rand;
  phase: string | null;
  activeSeat: number;
  humanSeat: number;
  interruptOpen: boolean;
}): { wishes: BotEmote[]; memory: BotEmoteMemory } {
  const { bots, memory, now, rand } = args;
  if (args.phase !== "turn" || args.interruptOpen) return { wishes: [], memory };
  const nextIdleAt = { ...memory.nextIdleAt };
  const wishes: BotEmote[] = [];
  for (const b of bots) {
    if ((nextIdleAt[b.id] ?? Infinity) > now) continue;
    if (args.activeSeat !== b.seat && args.activeSeat !== args.humanSeat) continue;
    nextIdleAt[b.id] = now + between(BOT_EMOTE.idleIntervalMs, rand) / b.talkativeness;
    const c = candidate(b, "idle", rand);
    if (c) wishes.push({ ...c, delayMs: Math.round(between(BOT_EMOTE.idleDelayMs, rand)) });
  }
  return { wishes, memory: { ...memory, nextIdleAt } };
}
