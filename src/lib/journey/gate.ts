import { withNext } from "@/lib/auth/nextPath";

/** Where the journey lives, and where a signed-out visitor returns to after sign-in or sign-up. */
export const JOURNEY_PATH = "/journey";

/**
 * The two ways in for a signed-out visitor to Story Mode (it needs an account): both carry
 * `next=/journey`, so the player lands back on the road. Pure, so the gate page and its test share it.
 */
export function journeyGateLinks(): { create: string; signIn: string } {
  return { create: withNext("/join", JOURNEY_PATH), signIn: withNext("/login", JOURNEY_PATH) };
}

/** The short pitch on the gate: what an account buys here, in the order a player cares about. */
export const JOURNEY_GATE_COPY = {
  title: "Story Mode",
  lede: "Create a free account to play Story Mode and find Grandma's stolen deck: your stars and rewards are saved to your account.",
  points: [
    "Eleven levels, each in its own room against its own bots",
    "Three star tiers per level, each one harder than the last",
    "Unlock legendary characters, kept on your account",
  ],
} as const;
