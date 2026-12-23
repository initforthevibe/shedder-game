import { randomBytes } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Account pre-hijacking guard (migration 0012). Call before emailing any sign-in or sign-up link:
 * when the email belongs to an unconfirmed account that has a password, that password may have
 * been set by someone else, so it is replaced with a random one before the link (which confirms
 * the email) can make it valid. The real owner signs in with the link and can set a password on
 * the account page. Fails closed: returns false when it could not check or reset, and the caller
 * then sends no link (security review 2026-11-16).
 */
export async function scrubUnconfirmedPassword(email: string): Promise<boolean> {
  try {
    const db = createServiceClient();
    const { data: userId, error } = await db.rpc("unconfirmed_password_user", { p_email: email });
    if (error) {
      console.error("scrubUnconfirmedPassword: lookup failed", error.code);
      return false;
    }
    if (typeof userId !== "string") return true;
    const { error: updateError } = await db.auth.admin.updateUserById(userId, {
      password: randomBytes(32).toString("base64url"),
    });
    if (updateError) {
      console.error("scrubUnconfirmedPassword: reset failed", updateError.status);
      return false;
    }
    return true;
  } catch (caught) {
    console.error("scrubUnconfirmedPassword threw", caught instanceof Error ? caught.name : "unknown");
    return false;
  }
}
