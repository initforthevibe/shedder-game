// Pure helpers behind the analytics calls. No PostHog, React or Next imports.
import { analyticsRuleset, rulesetChoiceOf } from "@/lib/game/customRuleset";
import type { GameMode, Ruleset, TableKind } from "./events";

const DEFAULT_HOST = "https://eu.i.posthog.com";

/**
 * The PostHog settings, or null when there is no key. Null means analytics is completely
 * inert: nothing is initialised, nothing is sent (local dev, tests, previews without env).
 */
export function analyticsConfig(env: {
  key: string | undefined;
  host: string | undefined;
}): { key: string; host: string } | null {
  const key = env.key?.trim();
  if (!key) return null;
  return { key, host: env.host?.trim() || DEFAULT_HOST };
}

/**
 * Ingestion, static-assets and app hosts for a PostHog ingestion host such as
 * https://eu.i.posthog.com. Anything unrecognised falls back to the EU cloud.
 */
export function posthogHosts(host: string | undefined): { ingest: string; assets: string; ui: string } {
  const match = /^https:\/\/(eu|us)\.i\.posthog\.com\/?$/.exec((host ?? "").trim());
  const region = match ? match[1] : "eu";
  return {
    ingest: `https://${region}.i.posthog.com`,
    assets: `https://${region}-assets.i.posthog.com`,
    ui: `https://${region}.posthog.com`,
  };
}

/**
 * "basic" for the Standard preset, "sa" for the Advanced preset, "custom" for any other table
 * (DEV-534). Same rule as `rulesetChoiceOf`; the SQL twin is `analytics.ruleset_kind` in
 * supabase/migrations/0022_analytics_ruleset_kind_custom.sql. Reads old stored rulesets
 * (switches) and new ones (powers) alike. The ruleset's name is never read.
 */
export function rulesetOf(config: { cards?: object } | null | undefined): Ruleset {
  return analyticsRuleset(rulesetChoiceOf(config as Parameters<typeof rulesetChoiceOf>[0]));
}

/**
 * True only when a game is seen to change into "finished". The first phase a viewer ever
 * sees (null before) never counts, so opening or reloading a finished game stays quiet.
 */
export function shouldTrackFinish(prev: string | null, next: string | null): boolean {
  return prev !== null && prev !== "finished" && next === "finished";
}

/** The viewer's own game_finished properties, or null for a spectator or an unusable order. */
export function finishProps(input: {
  finishedOrder: readonly string[] | null | undefined;
  myId: string;
  mode: GameMode;
  ruleset: Ruleset;
}): {
  players: number;
  mode: GameMode;
  ruleset: Ruleset;
  position: number;
  was_shithead: boolean;
  table: TableKind;
} | null {
  const order = input.finishedOrder;
  if (!order || order.length < 2 || !input.myId) return null;
  const index = order.indexOf(input.myId);
  if (index < 0) return null;
  return {
    players: order.length,
    mode: input.mode,
    ruleset: input.ruleset,
    position: index + 1,
    was_shithead: index === order.length - 1,
    table: "felt",
  };
}

export { scrubEvent, scrubPath, scrubText, scrubUrl } from "./scrub";
