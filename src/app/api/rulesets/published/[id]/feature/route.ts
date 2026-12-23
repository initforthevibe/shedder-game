import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient, jsonError } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isRulesetId } from "@/lib/game/savedRulesets";
import { isModerator } from "@/lib/avatarUpload";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Feature or unfeature a published ruleset (DEV-1282): body exactly { featured: boolean }.
 * Moderators only (AVATAR_MODERATOR_IDS); everyone else, signed out included, gets a plain 404.
 */
export async function PUT(request: Request, { params }: Ctx) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !isModerator(user, process.env.AVATAR_MODERATOR_IDS)) return jsonError(404, "not_found");
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }
  const keys = body && typeof body === "object" && !Array.isArray(body) ? Object.keys(body) : [];
  const featured = keys.length === 1 ? (body as Record<string, unknown>).featured : undefined;
  if (typeof featured !== "boolean") return jsonError(400, "bad request");
  if (!isRulesetId(id)) return jsonError(404, "not_found");

  const { data, error } = await createServiceClient()
    .from("published_rulesets")
    .update({ featured_at: featured ? new Date().toISOString() : null })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("ruleset feature failed", error);
    return jsonError(500, "could not save");
  }
  if (!data || data.length === 0) return jsonError(404, "not_found");
  return NextResponse.json({ featured }, { headers: { "Cache-Control": "private, no-store" } });
}
