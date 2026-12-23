/**
 * The "party blower": a supplied sound file played once on your own device when you go out
 * (the win and every other place but last, or the pay-off of your own successful last-card
 * flip). Only the file's location lives here; the load state machine is shared (`soundFile.ts`)
 * and the Web Audio calls live in `sound.ts`. The fallback is the synthesized fanfare.
 */

/** Static file on the site's own origin. See docs/sounds.md. */
export const PARTY_BLOWER_URL = "/sounds/party-blower.mp3";

/** The crowd cheering and applause (6.2 s): the other half of the party sound. Only its first 4 s play, fading out over 800 ms. */
export const PARTY_CHEER_URL = "/sounds/party-cheer.mp3";
export const PARTY_CHEER_TRIM = { playMs: 4000, fadeMs: 800 } as const;

export type PartySoundId = "blower" | "cheer";

/**
 * The winner's party moment is the blower or the cheer, an even coin flip; second and third place
 * always get the blower (owner 2026-11-24: the cheer is for the winner only). `random` is injectable for tests.
 */
export function pickPartySound(winner: boolean, random: () => number = Math.random): PartySoundId {
  if (!winner) return "blower";
  return random() < 0.5 ? "blower" : "cheer";
}
