import { copyText, isCleanCopyNow } from "@/lib/copy/clean";
import { withRef } from "./referral";
// Building an invitation to send outside the platform (DEV-589): the message, the link and the
// links into WhatsApp, mail, text and Telegram. Pure: no Next, React or browser imports (the share
// check takes the navigator as an argument).

export type InviteKind = "room" | "league" | "ruleset";

export interface InviteMessageInput {
  kind: InviteKind;
  /** The inviter's display name; optional, collapsed and cut to NAME_MAX. Never goes in a link. */
  inviterName?: string;
  /** Room invites: the six-character code, the fallback when the link does not open. */
  roomCode?: string;
  /** League invites: the league's name. */
  leagueName?: string;
  /** Ruleset invites: the published ruleset's name. The message names it, never the sharer. */
  rulesetName?: string;
}

export interface InviteMessage {
  /** Subject line / share sheet title. */
  title: string;
  /** The body WITHOUT the link; the share sheet and the link keys add the URL themselves. */
  text: string;
}

/** What `navigator.share` takes. */
export interface InviteShareData {
  title: string;
  text: string;
  url: string;
}

const NAME_MAX = 40;

/** Collapse whitespace and control characters, cut to `max` characters; empty when nothing is left. */
function cleanName(value: string | undefined, max = NAME_MAX): string {
  if (!value) return "";
  // \s covers line and paragraph separators; other control characters become spaces too.
  const flat = Array.from(value)
    .map((ch) => (ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(flat).slice(0, max).join("").trim();
}

/** Friendly copy, no emoji. The name opens the line when there is one. */
export function buildInviteMessage(input: InviteMessageInput, clean: boolean = isCleanCopyNow()): InviteMessage {
  const inviter = cleanName(input.inviterName);
  if (input.kind === "ruleset") {
    const ruleset = cleanName(input.rulesetName, 60);
    return {
      title: copyText("share.rulesetTitle", clean),
      text: ruleset ? copyText("share.rulesetText", clean, { ruleset }) : copyText("share.rulesetTextBare", clean),
    };
  }
  if (input.kind === "league") {
    const league = cleanName(input.leagueName, 60);
    const subject = league ? `the league "${league}"` : "my league";
    return {
      title: copyText("share.leagueTitle", clean),
      text: inviter
        ? copyText("share.leagueTextFrom", clean, { inviter, subject })
        : copyText("share.leagueText", clean, { subject }),
    };
  }
  const code = (input.roomCode ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const opening = inviter ? copyText("share.roomOpeningFrom", clean, { inviter }) : copyText("share.roomOpening", clean);
  return {
    title: copyText("share.roomTitle", clean),
    text: code ? `${opening} If the link does not open, use room code ${code} on shithead.eu.` : opening,
  };
}

/** The message and the link in one text, for channels that take one body (WhatsApp, mail, text). */
export function inviteBody(message: InviteMessage, url: string): string {
  return `${message.text}\n${url}`;
}

export function shareData(message: InviteMessage, url: string): InviteShareData {
  return { title: message.title, text: message.text, url };
}

const enc = encodeURIComponent;

/** Opens WhatsApp (the app, or WhatsApp Web on a computer) with the text ready; the sender picks people. */
export function whatsappUrl(message: InviteMessage, url: string): string {
  return `https://wa.me/?text=${enc(inviteBody(message, url))}`;
}

/** `%20` not `+`: mail clients show a plus literally. */
export function mailtoUrl(message: InviteMessage, url: string): string {
  return `mailto:?subject=${enc(message.title)}&body=${enc(inviteBody(message, url))}`;
}

/** The `sms:?&body=` form is the one iOS and Android both accept. */
export function smsUrl(message: InviteMessage, url: string): string {
  return `sms:?&body=${enc(inviteBody(message, url))}`;
}

export function telegramUrl(message: InviteMessage, url: string): string {
  return `https://t.me/share/url?url=${enc(url)}&text=${enc(message.text)}`;
}

/** The slice of `navigator` the share check reads. */
export interface ShareNavigator {
  share?: (data: InviteShareData) => Promise<void>;
  canShare?: (data: InviteShareData) => boolean;
}

/** True when the browser has a share sheet that accepts this data (feature detection, never user agents). */
export function canShareInvite(nav: ShareNavigator | undefined, data: InviteShareData): boolean {
  if (!nav || typeof nav.share !== "function") return false;
  if (typeof nav.canShare !== "function") return true;
  try {
    return nav.canShare(data);
  } catch {
    return false;
  }
}

/** The person closed the share sheet: not an error. */
export function isAbortError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "AbortError";
}

export function roomInviteUrl(origin: string, roomId: string): string {
  return `${origin}/room/${roomId}`;
}

/** The path of a published ruleset's public page (the invite panel adds the referral code itself). */
export function rulesetSharePath(id: string): string {
  return `/rulesets/${id}`;
}

/** The link to share for a published ruleset: its public page, with the sharer's referral code when given. */
export function rulesetShareUrl(origin: string, id: string, ref?: string | null): string {
  return `${origin}${withRef(rulesetSharePath(id), ref)}`;
}

export interface LeagueShare {
  id: string;
  visibility: "invite_only" | "request" | "public";
  /** Only the league admin receives the code. */
  inviteCode: string | null;
}

/**
 * The link to share for a league, or null when this viewer may not share one: a public league shares
 * its page; an invite-only league shares the code link, and only the admin has the code.
 */
export function leagueInviteUrl(origin: string, league: LeagueShare): string | null {
  // Public and By request leagues share their page (outsiders see the outsider view and can join or
  // ask); only an Invite only league shares the code link.
  if (league.visibility !== "invite_only") return `${origin}/leagues/${league.id}`;
  if (league.inviteCode) return `${origin}/leagues/join?code=${enc(league.inviteCode)}`;
  return null;
}
