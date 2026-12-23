import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { isMember } from "@/lib/game/leagues";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/follows/rules";
import { emailKey, normaliseEmail } from "@/lib/leagues/findPlayer";
import { invitePlayer } from "@/lib/leagues/invitesLoad";
import {
  EMAIL_INVITES_PER_ADDRESS_PER_HOUR,
  EMAIL_INVITES_PER_HOUR,
  INVITES_PER_HOUR,
} from "@/lib/leagues/limits";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Invite a player by email address (DEV-586). NO ACCOUNT ENUMERATION: the answer is `200 { ok: true }`
 * whether or not the address has an account and whether or not the invite was allowed (already a
 * member, already invited, cooldown, the player holds too many pending invitations). The address is
 * resolved server-side only (`profile_id_by_email`, service role); an unknown address is replaced by
 * a random id so `invitePlayer` runs the very same reads, and only a real account gets a row written
 * (flagged `via_email`, which every inviter-side view ignores, DEV-587). The invitee's pending cap
 * and the per-pair limit are applied silently. The league-level answers (409 full, 409 too many
 * pending) do not depend on the address.
 * Never log or return the address; the per-address limit is keyed on an HMAC of it.
 */
export async function POST(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON");
  }
  const email = normaliseEmail(body && typeof body === "object" ? (body as Record<string, unknown>).email : undefined);
  if (!email) return jsonError(422, "invalid email address");

  const db = createServiceClient();
  if (!(await isMember(db, id, user.id))) return jsonError(404, "not found");

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (
    !(await rateLimit(`league-email:${user.id}`, EMAIL_INVITES_PER_HOUR, 3600)) ||
    !(await rateLimit(`league-email-target:${emailKey(email, secret)}`, EMAIL_INVITES_PER_ADDRESS_PER_HOUR, 3600)) ||
    !(await rateLimit(`league-invite:${user.id}`, INVITES_PER_HOUR, 3600))
  ) {
    return jsonError(429, "slow down");
  }

  const lookup = await db.rpc("profile_id_by_email", { p_email: email });
  if (lookup.error) {
    console.error("league invite by email: lookup failed", lookup.error.code);
    return jsonError(500, "could not invite");
  }
  const found = typeof lookup.data === "string" && isUuid(lookup.data) ? lookup.data : null;
  const result = await invitePlayer(db, id, user.id, found ?? randomUUID(), { viaEmail: true });

  if (result.status === "full") return jsonError(409, "league is full");
  if (result.status === "pendingCap") return jsonError(409, "too many pending invites");
  if (result.status === "error") return jsonError(500, "could not invite");
  // "ok" and "notFound" (no account, already a member, already invited, cooldown, flood cap) look the same.
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
