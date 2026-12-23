import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isDeleteConfirmed, isUserAlreadyGone } from "@/lib/auth/deleteAccount";
import { removeAllUploadFiles } from "@/lib/avatarUploadStorage";

/**
 * Delete the signed-in player's own account (DEV-560). Body: { confirm: true }.
 * Order matters: (1) public.delete_account hands over or closes what they host or run and removes
 * their personal rows in one transaction (migration 0015); if it fails nothing is deleted.
 * (2) The auth user is deleted through the admin API, which cascades the profile and nulls the
 * player in shared game history. (3) The session cookies are cleared. If (2) fails after (1) the
 * answer is `delete_incomplete`; both steps are safe to repeat. Spec:
 * docs/superpowers/specs/2026-11-17-delete-account-design.md. Logs carry no personal data.
 */
export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  // Cookie-authenticated and destructive: refuse cross-site requests.
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  if (!(await rateLimit(`account-delete:${user.id}`, 3, 3600))) return jsonError(429, "too_many");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  if (!isDeleteConfirmed(body)) return jsonError(400, "confirm_required");

  const db = createServiceClient();

  // Uploaded pictures (DEV-449) live in Storage, which SQL cannot clean: remove them first and
  // fail closed, so no file outlives the account. Safe to repeat.
  if (!(await removeAllUploadFiles(db, user.id))) {
    console.error("delete account: uploaded pictures not removed");
    return jsonError(500, "delete_failed");
  }

  const { error: rpcError } = await db.rpc("delete_account", { p_user: user.id });
  if (rpcError) {
    console.error("delete account: cleanup failed", { code: rpcError.code });
    return jsonError(500, "delete_failed");
  }

  const { error: authError } = await db.auth.admin.deleteUser(user.id);
  if (authError && !isUserAlreadyGone(authError)) {
    console.error("delete account: auth user not deleted", { status: authError.status, code: authError.code });
    return jsonError(500, "delete_incomplete");
  }

  // The session is dead now; this only clears the cookies. Never fail the request over it.
  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // the cookies expire with the (now unknown) session anyway
  }

  return NextResponse.json({ ok: true });
}
