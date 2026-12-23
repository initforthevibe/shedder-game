import { normaliseForGuard } from "@/lib/game/marketplace";

// The chat text filter (DEV-592). Pure. The game is called what it is called, so casual swearing
// stays; only slurs and hate terms are masked, and links, email addresses and phone numbers are
// refused. Used on send (browser and server) and again on display for messages from older clients.

/** Slurs and hate terms. Matched on the normalised form (accents, leetspeak, separators, repeats). */
export const BLOCKED_TERMS = [
  "nigger",
  "nigga",
  "faggot",
  "kike",
  "chink",
  "tranny",
  "retard",
  "wetback",
  "gook",
] as const;

export const MAX_CHAT_TEXT = 200;

export type ChatTextProblem = "link" | "contact";

export type FilteredText = { kind: "ok"; text: string } | { kind: "rejected"; problem: ChatTextProblem };

/** The fixed message the sender sees when a text is refused. */
export const REJECTED_MESSAGE = "Links, email addresses and phone numbers are not allowed in chat.";

const LINK =
  /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|nl|eu|co|me|app|gg|ly|xyz|info|biz|ru|de|uk|tv|link|click|site|online)\b)/i;
const EMAIL = /[a-z0-9._%+-]+\s?(?:@|\[at\]|\(at\))\s?[a-z0-9.-]+/i;

/** Seven or more digits once separators (spaces, dots, dashes, brackets) are ignored. */
function hasPhoneNumber(text: string): boolean {
  const runs = text.match(/\+?\d[\d\s().-]{5,}\d/g) ?? [];
  return runs.some((r) => r.replace(/\D/g, "").length >= 7);
}

const NORMAL_TERMS = BLOCKED_TERMS.map((w) => normaliseForGuard(w));

function tokenHasTerm(token: string): boolean {
  const squashed = normaliseForGuard(token);
  return squashed.length > 0 && NORMAL_TERMS.some((w) => squashed.includes(w));
}

/**
 * Spans of the text (token index ranges) that hold a blocked term: one token, or a run of short
 * tokens spelled out letter by letter ("n i g g a"). Words are checked one at a time, never the
 * whole text squashed together, so "took ike" is not read as a term.
 */
function offendingRanges(tokens: string[]): [number, number][] {
  const ranges: [number, number][] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokenHasTerm(tokens[i])) {
      ranges.push([i, i]);
      continue;
    }
    if (tokens[i].length > 2) continue;
    let j = i;
    while (j + 1 < tokens.length && tokens[j + 1].length <= 2) j++;
    if (j > i && tokenHasTerm(tokens.slice(i, j + 1).join(""))) {
      ranges.push([i, j]);
      i = j;
    }
  }
  return ranges;
}

/** True when the text contains a blocked term in any normalised spelling. */
export function containsBlockedTerm(text: string): boolean {
  return offendingRanges(text.split(/\s+/).filter(Boolean)).length > 0;
}

/** Masks blocked terms with asterisks, token by token, keeping the spacing. */
export function maskBlockedTerms(text: string): string {
  const parts = text.split(/(\s+)/);
  const tokenIdx: number[] = [];
  parts.forEach((p, i) => {
    if (p !== "" && !/^\s+$/.test(p)) tokenIdx.push(i);
  });
  const ranges = offendingRanges(tokenIdx.map((i) => parts[i]));
  if (ranges.length === 0) return text;
  for (const [from, to] of ranges) {
    for (let k = from; k <= to; k++) parts[tokenIdx[k]] = "*".repeat(parts[tokenIdx[k]].length);
  }
  return parts.join("");
}

/** Send path: a refusal for links, addresses and numbers, otherwise the masked text. */
export function filterChatText(raw: string): FilteredText {
  const text = raw.trim();
  if (LINK.test(text)) return { kind: "rejected", problem: "link" };
  if (EMAIL.test(text) || hasPhoneNumber(text)) return { kind: "rejected", problem: "contact" };
  return { kind: "ok", text: maskBlockedTerms(text).slice(0, MAX_CHAT_TEXT) };
}

/** Display path (second pass, older clients): masked text, or "[removed]" for what would be refused. */
export function displayChatText(raw: string): string {
  const r = filterChatText(raw);
  return r.kind === "ok" ? r.text : "[removed]";
}

/** Why a player name is not allowed, or null. Same blocklist; no links or addresses. */
export function displayNameProblem(name: string): string | null {
  if (containsBlockedTerm(name)) return "That name is not allowed.";
  if (LINK.test(name) || /@/.test(name)) return "A name cannot contain links or addresses.";
  return null;
}
