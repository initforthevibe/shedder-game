import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";
import { recordInviter } from "./recordInviter";
import { REF_COOKIE, decodeRefCookie, generateRefCode, parseRefCode, refCookieOptions } from "./referral";

/**
 * The player's referral code, created on first use. Service client only (the table has no browser
 * policies). Null on a database error. A race on the primary key or the unique code is retried by
 * reading again / drawing a new code.
 */
export async function getOrCreateReferralCode(db: SupabaseClient, profileId: string): Promise<string | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: existing, error } = await db.from("referral_codes").select("code").eq("profile_id", profileId).maybeSingle();
    if (error) {
      console.error("referral code: read failed", error.code);
      return null;
    }
    if (existing?.code) return existing.code as string;
    const code = generateRefCode(crypto.getRandomValues(new Uint8Array(16)));
    const { error: insertError } = await db.from("referral_codes").insert({ profile_id: profileId, code });
    if (!insertError) return code;
    // 23505: another request created this player's row, or the code collided: read or draw again.
    if (insertError.code !== "23505") {
      console.error("referral code: insert failed", insertError.code);
      return null;
    }
  }
  return null;
}

/** Whose code this is, or null for an unknown or malformed one. */
export async function referrerOf(db: SupabaseClient, rawCode: unknown): Promise<string | null> {
  const code = parseRefCode(rawCode);
  if (!code) return null;
  const { data, error } = await db.from("referral_codes").select("profile_id").eq("code", code).maybeSingle();
  if (error || !data) return null;
  return data.profile_id as string;
}

/**
 * A NEW account becoming active (first sign-in or confirmation, before the welcome steps) credits the
 * player whose link brought them: the `ref` cookie is resolved here and recorded through recordInviter
 * (first inviter wins, never yourself, account at most 48 hours old). An unknown or malformed code is
 * ignored without a trace, so nothing on screen differs for a valid and an invalid code. The cookie is
 * cleared afterwards either way. Never throws; the code is never logged.
 */
export async function creditReferralFromCookie(inviteeId: string): Promise<void> {
  try {
    const jar = await cookies();
    const code = decodeRefCookie(jar.get(REF_COOKIE)?.value);
    if (jar.get(REF_COOKIE)) {
      try {
        jar.set(REF_COOKIE, "", refCookieOptions(process.env.NODE_ENV === "production", 0));
      } catch {
        // a context that cannot write cookies (a page render): the credit still runs
      }
    }
    if (!code) return;
    const db = createServiceClient();
    const referrer = await referrerOf(db, code);
    if (!referrer) return;
    await recordInviter(db, inviteeId, referrer);
  } catch {
    // referral credit is best effort and must never break sign-in
  }
}
