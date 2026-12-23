// Ruleset marketplace (DEV-520, spec docs/superpowers/specs/2026-11-18-ruleset-marketplace-design.md).
// Pure rules: publish validation, the name guard, vote rules, sorting, copy to account. No React,
// no Supabase.
import {
  MAX_SAVED_RULESETS,
  RULESET_NAME_MAX,
  cleanRulesetName,
  customRulesetShapeProblem,
  rulesetNameProblem,
  sameCustomRuleset,
  toStoredRuleset,
  type CustomRuleset,
} from "./customRuleset";
import { REMOVED_PLAYER_NAME } from "./removedPlayer";

export const MAX_PUBLISHED_RULESETS = 10;
/** Reports that hide a published ruleset (the database trigger uses the same number). */
export const REPORT_HIDE_AT = 3;
/** Rows in one listing. */
export const MARKETPLACE_PAGE = 50;

export type MarketSort = "popular" | "new";

/** A published ruleset as the browse page sees it. */
export interface PublishedRuleset {
  id: string;
  name: string;
  ruleset: CustomRuleset;
  /** Display name of the author; null once the account is gone. */
  author: string | null;
  votes: number;
  /** I voted for it. */
  voted: boolean;
  /** I published it. */
  mine: boolean;
  /** Published by shithead.eu itself (author is null, shown as "shithead.eu"); never mine. */
  official: boolean;
  /** Featured by a moderator (a badge and a higher place in the list; changes no rule). */
  featured: boolean;
  createdAt: string;
}

export function parseSort(value: unknown): MarketSort {
  return value === "new" ? "new" : "popular";
}

// --- name guard -------------------------------------------------------------------------------

// Slurs only. Mild swearing is fine: the game is called Shithead.
const BLOCKED = ["nigger", "nigga", "faggot", "kike", "chink", "tranny", "retard"];

const SWAPS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", $: "s", "@": "a", "!": "i" };

/** Lowercase, no accents, letter swaps undone, separators and repeated letters removed. */
export function normaliseForGuard(name: string): string {
  const plain = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[013457$@!]/g, (c) => SWAPS[c] ?? c)
    .replace(/[^a-z]/g, "");
  return plain.replace(/(.)\1+/g, "$1");
}

/** Why a name cannot be published, or null: the saved-name rules plus links and the blocklist. */
export function publishedNameProblem(name: unknown): string | null {
  const base = rulesetNameProblem(name);
  if (base) return base;
  const clean = cleanRulesetName(name as string);
  if (/https?:|www\.|\.[a-z]{2,}\/|@/i.test(clean)) return "name cannot contain links or addresses";
  const squashed = normaliseForGuard(clean);
  if (BLOCKED.some((w) => squashed.includes(normaliseForGuard(w)))) return "name is not allowed";
  return null;
}

// --- publish ---------------------------------------------------------------------------------

export type PublishCheck =
  | { ok: true; name: string; ruleset: CustomRuleset }
  | { ok: false; status: 409 | 422; error: string };

/**
 * Whether a saved ruleset can be published, given what the player already has published. The
 * published copy is the saved name and the stored four-field table.
 */
export function checkPublish(
  saved: { name: unknown; ruleset: unknown },
  alreadyPublished: { ruleset: CustomRuleset }[],
): PublishCheck {
  const nameProblem = publishedNameProblem(saved.name);
  if (nameProblem) return { ok: false, status: 422, error: nameProblem };
  const shape = customRulesetShapeProblem(saved.ruleset);
  if (shape) return { ok: false, status: 422, error: `invalid ruleset: ${shape}` };
  if (alreadyPublished.length >= MAX_PUBLISHED_RULESETS) return { ok: false, status: 409, error: "too many published rulesets" };
  const ruleset = toStoredRuleset(saved.ruleset as CustomRuleset);
  if (alreadyPublished.some((p) => sameCustomRuleset(p.ruleset, ruleset))) {
    return { ok: false, status: 409, error: "already published" };
  }
  return { ok: true, name: cleanRulesetName(saved.name as string), ruleset };
}

/** True when this table is already among the player's published ones (to grey out Publish). */
export function isPublished(ruleset: CustomRuleset, mine: { ruleset: CustomRuleset }[]): boolean {
  return mine.some((p) => sameCustomRuleset(p.ruleset, ruleset));
}

// --- votes -----------------------------------------------------------------------------------

export type VoteProblem = "own" | "hidden" | null;

/** Why this player cannot vote on a ruleset, or null. */
export function voteProblem(target: { authorId: string | null; hidden: boolean }, voterId: string): VoteProblem {
  if (target.hidden) return "hidden";
  if (target.authorId !== null && target.authorId === voterId) return "own";
  return null;
}

/** The ruleset after my vote is set (idempotent: voting twice or unvoting twice changes nothing). */
export function applyVote<T extends { votes: number; voted: boolean }>(item: T, voted: boolean): T {
  if (item.voted === voted) return item;
  return { ...item, voted, votes: Math.max(0, item.votes + (voted ? 1 : -1)) };
}

// --- sorting ---------------------------------------------------------------------------------

type Sortable = Pick<PublishedRuleset, "id" | "votes" | "createdAt"> & Partial<Pick<PublishedRuleset, "official" | "featured">>;

/**
 * Order of the browse list: official rulesets first (so the official Advanced stays reachable),
 * then featured ones, then popular = votes, newest, id; new = newest, id.
 */
export function compareListing(sort: MarketSort) {
  return (a: Sortable, b: Sortable): number => {
    if ((a.official === true) !== (b.official === true)) return a.official === true ? -1 : 1;
    if ((a.featured === true) !== (b.featured === true)) return a.featured === true ? -1 : 1;
    if (sort === "popular" && a.votes !== b.votes) return b.votes - a.votes;
    const t = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (t !== 0) return t;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  };
}

export function sortListing<T extends Sortable>(items: T[], sort: MarketSort): T[] {
  return [...items].sort(compareListing(sort));
}

// --- copy to account -------------------------------------------------------------------------

export type CopyCheck =
  | { ok: true; name: string; ruleset: CustomRuleset }
  | { ok: false; status: 409 | 422; error: string };

/** The saved ruleset a player gets from a published one, or why they cannot have it. */
export function copyToAccount(published: { name: string; ruleset: unknown }, savedCount: number): CopyCheck {
  if (savedCount >= MAX_SAVED_RULESETS) return { ok: false, status: 409, error: "too many saved rulesets" };
  const shape = customRulesetShapeProblem(published.ruleset);
  if (shape) return { ok: false, status: 422, error: `invalid ruleset: ${shape}` };
  const name = cleanRulesetName(published.name).slice(0, RULESET_NAME_MAX).trim() || "Ruleset";
  return { ok: true, name, ruleset: toStoredRuleset(published.ruleset as CustomRuleset) };
}

// --- display ---------------------------------------------------------------------------------

/** The name an official ruleset is published under. */
export const OFFICIAL_AUTHOR = "shithead.eu";

export function authorLabel(author: string | null | undefined, official = false): string {
  if (official) return OFFICIAL_AUTHOR;
  const t = author?.trim();
  return t ? t : REMOVED_PLAYER_NAME;
}

export function votesLabel(n: number): string {
  return n === 1 ? "1 vote" : `${n} votes`;
}

export type MarketAction = "load" | "publish" | "unpublish" | "vote" | "save" | "report";

/** The fixed message for a failed marketplace action (never the server text). */
export function marketplaceErrorMessage(action: MarketAction, status: number | "network"): string {
  if (status === 401) return "Sign in first.";
  if (status === 429) return "Too many tries. Wait a minute.";
  if (action === "publish") {
    if (status === 409) return `Already published, or you have ${MAX_PUBLISHED_RULESETS} published. Unpublish one first.`;
    if (status === 422) return "That name cannot be published. Rename the ruleset (no links, no slurs).";
  }
  if (action === "vote" && status === 403) return "You cannot vote for your own ruleset.";
  if (action === "save" && status === 409) {
    return `You have ${MAX_SAVED_RULESETS} saved rulesets. Delete one on your account page first.`;
  }
  if (status === 404) return "That ruleset is gone. Reload the page.";
  if (action === "load") return "Could not load the rulesets. Try again.";
  return "That did not work. Try again.";
}
