import type { SupabaseClient } from "@supabase/supabase-js";
import { capErrorOf, type CapError } from "./invites";

// The one member insert every league join path uses (code, id, accepted invitation, league
// creation), so the database caps (migration 0026) apply the same way everywhere (DEV-585).

export type JoinOutcome = "ok" | CapError | "error";

/** Insert a league member; the trigger errors become `full`, `membershipLimit` or `createLimit`. */
export async function insertLeagueMember(
  db: SupabaseClient,
  leagueId: string,
  profileId: string,
  role: "admin" | "member",
): Promise<JoinOutcome> {
  const { error } = await db.from("league_members").insert({ league_id: leagueId, profile_id: profileId, role });
  if (!error) return "ok";
  const cap = capErrorOf(error);
  if (cap) return cap;
  console.error("league member insert failed", error);
  return "error";
}

/** HTTP answer for a failed join: caps are 409 with a fixed code, anything else 500. */
export function joinFailureStatus(outcome: Exclude<JoinOutcome, "ok">): { status: 409 | 500; error: string } {
  if (outcome === "full") return { status: 409, error: "league is full" };
  if (outcome === "membershipLimit") return { status: 409, error: "too many leagues joined" };
  if (outcome === "createLimit") return { status: 409, error: "too many leagues created" };
  return { status: 500, error: "Failed to join league" };
}
