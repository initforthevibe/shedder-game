// League size and abuse caps (DEV-585). The ONE place the numbers live in TypeScript; the same
// numbers sit in supabase/migrations/0026_league_invitations.sql (a test keeps them equal).

/** Members in one league. Enforced by a database trigger and by the join routes. */
export const MAX_LEAGUE_MEMBERS = 100;
/** Leagues one player may be a member of. */
export const MAX_LEAGUE_MEMBERSHIPS = 25;
/** Leagues one player may create (be the admin of at creation). */
export const MAX_LEAGUES_CREATED = 10;
/** Pending (unanswered) invitations one league may hold. A route cap only. */
export const MAX_PENDING_INVITES_PER_LEAGUE = 50;
/** Invitations one player may send per hour. */
export const INVITES_PER_HOUR = 30;
/** Days after a decline before the same player may be invited to the same league again. */
export const REINVITE_COOLDOWN_DAYS = 7;
/**
 * Pending invitations one player may hold across all leagues that count toward the cap (DEV-586;
 * invites from friends do not count, DEV-587). Route AND database trigger (migrations 0027, 0028).
 */
export const MAX_PENDING_INVITES_PER_INVITEE = 20;
/** Hard ceiling of pending invitations per invitee, whatever their source (DEV-587, trigger only). */
export const MAX_PENDING_INVITES_HARD_CEILING = 100;
/** Pending invitations one inviter may have on one invitee at once (DEV-587). Route AND trigger. */
export const MAX_PENDING_PER_INVITER_PER_INVITEE = 2;
/** A pending invitation older than this many days is expired: not counted, not listed, not answerable (DEV-587). */
export const INVITE_EXPIRY_DAYS = 30;
/** "Decline all" presses per 10 minutes per player (DEV-587). */
export const DECLINE_ALL_PER_10_MIN = 10;
/** Player searches by name per hour per player (DEV-586). */
export const FIND_SEARCHES_PER_HOUR = 20;
/** Invitations by email address per hour per player (DEV-586). */
export const EMAIL_INVITES_PER_HOUR = 10;
/** Invitations by email address per hour per target address, across all players (DEV-586). */
export const EMAIL_INVITES_PER_ADDRESS_PER_HOUR = 3;

// League privacy tiers (migration 0036; spec docs/superpowers/specs/2026-11-20-league-privacy-tiers-design.md).
// The numbers that also sit in the SQL are kept equal by privacyLimitsMigration.test.ts.

/** Pending join requests one league may hold (By request level). Trigger. */
export const MAX_PENDING_REQUESTS_PER_LEAGUE = 50;
/** Pending join requests one player may hold across all leagues. Trigger. */
export const MAX_PENDING_REQUESTS_PER_PLAYER = 10;
/** A pending join request older than this many days is expired: not counted, not listed, not answerable. */
export const REQUEST_EXPIRY_DAYS = 30;
/** Days after a decline before the same player may ask the same league again. */
export const REQUEST_COOLDOWN_DAYS = 14;
/** Join requests one player may send per hour. */
export const JOIN_REQUESTS_PER_HOUR = 10;
/** Join requests per client address per hour (accounts are free). */
export const JOIN_REQUESTS_PER_ADDRESS_PER_HOUR = 40;
/** League settings changes (level, rail switch) per admin per hour. */
export const LEAGUE_SETTINGS_PER_HOUR = 10;
/** Accept or decline presses per admin per hour. */
export const REQUEST_DECISIONS_PER_HOUR = 120;
/** "Show on profile" toggles per player per hour. */
export const SHOW_ON_PROFILE_PER_HOUR = 60;
/** Leagues listed on one profile. */
export const MAX_PROFILE_LEAGUES = 25;
/** Rows of the public directory (`/leagues/browse`). */
export const BROWSE_LIMIT = 100;

// Outsider rail (members are unchanged). Used by slice B; the first number is also in the SQL
// (`rail_touch`, `p_outsider_cap`).
/** Of the 25 viewers of one game at most this many may be outsiders, so members keep 10 places. */
export const MAX_RAIL_OUTSIDERS_PER_GAME = 15;
/** New outsider viewers per player per 10 minutes. */
export const RAIL_OUTSIDER_OPEN_PER_10_MIN = 10;
/** Rail chat messages per outsider per 10 seconds. */
export const RAIL_OUTSIDER_CHAT_PER_10S = 4;
/** An outsider may send rail chat or emotes only with an onboarded account at least this old. */
export const RAIL_OUTSIDER_MIN_ACCOUNT_HOURS = 24;
