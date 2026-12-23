// League settings (level and the rail switch): the pure parts of `PATCH /api/leagues/[id]`.

import { railTopic } from "@/lib/realtime/topics";
import {
  confirmationFor,
  effectsFor,
  isLevel,
  levelTransition,
  levelOf,
  PUBLIC_LEVEL,
  type LeagueLevel,
  type LevelTransition,
} from "./visibility";

export type Confirm = "public" | "downgrade";

export interface SettingsPatch {
  visibility?: LeagueLevel;
  confirm?: Confirm;
  railPublic?: boolean;
}

export type ParsedPatch = { ok: true; patch: SettingsPatch } | { ok: false };

/** A body of `{ visibility?, confirm?, railPublic? }`. Anything else (types, unknown values) is refused. */
export function parseSettingsPatch(body: unknown): ParsedPatch {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false };
  const b = body as Record<string, unknown>;
  const patch: SettingsPatch = {};
  if (b.visibility !== undefined) {
    if (!isLevel(b.visibility)) return { ok: false };
    patch.visibility = b.visibility;
  }
  if (b.confirm !== undefined) {
    if (b.confirm !== "public" && b.confirm !== "downgrade") return { ok: false };
    patch.confirm = b.confirm;
  }
  if (b.railPublic !== undefined) {
    if (typeof b.railPublic !== "boolean") return { ok: false };
    patch.railPublic = b.railPublic;
  }
  if (patch.visibility === undefined && patch.railPublic === undefined) return { ok: false };
  return { ok: true, patch };
}

export type SettingsPlan =
  | { kind: "noop" }
  | { kind: "confirm_required"; confirm: Confirm; effects: string[] }
  | { kind: "apply"; to: LeagueLevel; railPublic: boolean | null; transition: LevelTransition };

/**
 * What a patch does to a league now at `from` (with `railConfirmed` = `rail_public_at` set).
 * Going Public asks `confirm: "public"`, leaving Public asks `confirm: "downgrade"`; a switch between
 * the two private levels needs none. `railPublic` only means something on a Public league (the
 * one-time confirmation for leagues that were public before the rail opened to outsiders).
 */
export function planSettings(from: unknown, railConfirmed: boolean, patch: SettingsPatch): SettingsPlan {
  const current = levelOf(from);
  const to = patch.visibility ?? current;
  const transition = levelTransition(current, to);
  const needed = confirmationFor(transition);
  if (needed && patch.confirm !== needed) {
    return { kind: "confirm_required", confirm: needed, effects: effectsFor(transition) };
  }
  let railPublic: boolean | null = null;
  if (to === PUBLIC_LEVEL && transition === "none" && patch.railPublic !== undefined) {
    if (patch.railPublic === railConfirmed) return { kind: "noop" };
    railPublic = patch.railPublic;
  }
  if (transition === "none" && railPublic === null) return { kind: "noop" };
  return { kind: "apply", to, railPublic, transition };
}

/**
 * One `ended` message per room whose outsiders just lost the rail (the league went non-public or
 * the admin switched outsider watching off). Same private topic the spectators receive the view on;
 * a client that gets it re-asks `GET /api/games/[id]/rail` (which re-checks access): members keep
 * watching, outsiders get the uniform refusal and drop. The topic also reaches members, which is why
 * the payload says who it is about. It carries nothing else.
 */
export function endedRailMessages(roomIds: readonly string[]): { topic: string; event: string; payload: unknown; private: true }[] {
  const out: { topic: string; event: string; payload: unknown; private: true }[] = [];
  for (const id of roomIds) {
    const topic = railTopic(id);
    if (topic) out.push({ topic, event: "ended", payload: { ended: true, scope: "outsiders" }, private: true });
  }
  return out;
}
