import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isRulesetId } from "@/lib/game/savedRulesets";
import { voteProblem } from "@/lib/game/marketplace";
import { getPublished } from "@/lib/game/publishedRulesets";

type Ctx = { params: Promise<{ id: string }> };

async function setVote(request: Request, { params }: Ctx, voted: boolean) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`ruleset-vote:${user.id}`, 60, 60))) return jsonError(429, "too many votes, try again in a minute");

  const { id } = await params;
  if (!isRulesetId(id)) return jsonError(404, "ruleset not found");
  const row = await getPublished(db, id);
  if (!row) return jsonError(404, "ruleset not found");

  if (voted) {
    const problem = voteProblem({ authorId: row.author_id, hidden: row.hidden }, user.id);
    if (problem === "own") return jsonError(403, "you cannot vote for your own ruleset");
    if (problem === "hidden") return jsonError(404, "ruleset not found");
    // Idempotent: a vote already there (unique key) is the same answer.
    const { error } = await db.from("published_ruleset_votes").insert({ ruleset_id: id, voter_id: user.id });
    if (error && error.code !== "23505") {
      console.error("vote failed", error);
      return jsonError(500, "failed to vote");
    }
  } else {
    const { error } = await db.from("published_ruleset_votes").delete().eq("ruleset_id", id).eq("voter_id", user.id);
    if (error) {
      console.error("unvote failed", error);
      return jsonError(500, "failed to remove the vote");
    }
  }
  const after = await getPublished(db, id);
  return NextResponse.json({ voted, votes: after?.vote_count ?? row.vote_count });
}

/** Upvote (one per player per ruleset, never your own). Idempotent. */
export function PUT(request: Request, ctx: Ctx) {
  return setVote(request, ctx, true);
}

/** Remove my upvote. Idempotent. */
export function DELETE(request: Request, ctx: Ctx) {
  return setVote(request, ctx, false);
}
