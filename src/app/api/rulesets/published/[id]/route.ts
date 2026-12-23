import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getPublicPublished } from "@/lib/game/publishedRulesets";
import { NextResponse } from "next/server";
import { jsonError } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isRulesetId } from "@/lib/game/savedRulesets";

/** One published ruleset for anyone, no sign-in (the share link). Same 404 for unknown, hidden and bad ids. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await getPublicPublished(createServiceClient(), id);
  if (!found) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(found, { headers: { "Cache-Control": "public, s-maxage=60" } });
}

/** Unpublish one of my own rulesets. Its votes go with it; copies others saved stay theirs. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id } = await params;
  if (!isRulesetId(id)) return jsonError(404, "ruleset not found");

  const { data, error } = await db
    .from("published_rulesets")
    .delete()
    .eq("id", id)
    .eq("author_id", user.id)
    .select("id");
  if (error) {
    console.error("unpublish failed", error);
    return jsonError(500, "failed to unpublish the ruleset");
  }
  if (!data || data.length === 0) return jsonError(404, "ruleset not found");
  return new NextResponse(null, { status: 204 });
}
