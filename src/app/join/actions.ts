"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { safeNextPath, withNext } from "@/lib/auth/nextPath";
import {
  EMAIL_PATTERN,
  confirmRedirectUrl,
  isCooldownError,
} from "@/lib/auth/magicLink";
import { passwordProblem } from "@/lib/auth/password";
import { nameProblemCode } from "@/lib/auth/name";
import { scrubUnconfirmedPassword } from "@/lib/auth/unconfirmedPassword";
import { linkRequestAllowed } from "@/lib/auth/linkLimits";
import { setCodeStep } from "@/lib/auth/codeStepCookie";
import { clearJoinFlash, setJoinFlash } from "@/lib/auth/joinFlashCookie";

function joinUrl(params: Record<string, string>, next: string): string {
  return withNext(`/join?${new URLSearchParams(params).toString()}`, next);
}

/**
 * Back to /join. The email and the name the player typed never go in the URL (DEV-564): they ride
 * in a short-lived cookie (`join_flash`) that /join reads to refill the form or to show the "check
 * your inbox" card. The URL carries only non-personal params (sent, error, code, via, resent, next).
 */
async function toJoin(params: Record<string, string>, next: string, email: string, name: string): Promise<never> {
  await setJoinFlash({ email, name });
  redirect(joinUrl(params, next));
}

/** "Wrong address? Start over": forgets the remembered email and name, back to the empty form. */
export async function startOverJoin(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  await clearJoinFlash();
  redirect(withNext("/join", next));
}

/**
 * Sign-up and resend both land here. The redirect after a successful send is the
 * same whether or not the email already has an account, so it never reveals one.
 * Supabase only applies `options.data` when it creates the user; for an existing
 * account the typed name is simply ignored.
 */
export async function sendSignUpLink(formData: FormData) {
  // The hidden field is untrusted input: validate it again here.
  const next = safeNextPath(formData.get("next"));
  const name = String(formData.get("display_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  // The step-2 "check your inbox" card posts resend=1; failures then stay on that card.
  const resend = formData.get("resend") === "1";
  const back: Record<string, string> = resend ? { sent: "1" } : {};

  const nameCode = nameProblemCode(name);
  if (nameCode) {
    await toJoin({ ...back, error: nameCode }, next, email, name);
  }
  if (!EMAIL_PATTERN.test(email)) {
    await toJoin({ ...back, error: "bad_email" }, next, email, name);
  }

  if (!(await linkRequestAllowed(email))) await toJoin({ ...back, error: "cooldown" }, next, email, name);
  // The link confirms the email: first make sure no stranger's password rides along (0012).
  // Fails closed: no link without it.
  if (!(await scrubUnconfirmedPassword(email))) await toJoin({ ...back, error: "send_failed" }, next, email, name);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: confirmRedirectUrl(next), data: { display_name: name } },
  });
  if (!error) return toJoin({ ...back, sent: "1" }, next, email, name);
  if (isCooldownError(error.message)) {
    await toJoin({ ...back, error: "cooldown" }, next, email, name);
  }
  console.error("sendSignUpLink: signInWithOtp failed", error.message);
  await toJoin({ ...back, error: "send_failed" }, next, email, name);
}

/**
 * "Email me a code" on the sign-up form, and its Resend on the code step. The same send as
 * sendSignUpLink (signInWithOtp creates the account for a new email, the name rides along, the
 * password of an unconfirmed account is replaced first, nothing goes out if that fails) but the
 * page then shows the code step; verifyEmailCode (login/actions) finishes it. A password sign-up
 * has no code step: its "check your inbox" card stays link-only.
 */
export async function sendSignUpCode(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const name = String(formData.get("display_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  // Name and email live in short-lived cookies, never in the URL: `code_step` once the send worked,
  // `join_flash` (refills the form) on an error. An error stays on the code step only when the
  // request came from it (resend=1).
  const onStep: Record<string, string> = formData.get("resend") === "1" ? { code: "1" } : {};

  const nameCode = nameProblemCode(name);
  if (nameCode) await toJoin({ ...onStep, error: nameCode }, next, email, name);
  if (!EMAIL_PATTERN.test(email)) await toJoin({ ...onStep, error: "bad_email" }, next, email, name);

  if (!(await linkRequestAllowed(email))) await toJoin({ ...onStep, error: "cooldown" }, next, email, name);
  if (!(await scrubUnconfirmedPassword(email))) await toJoin({ ...onStep, error: "send_failed" }, next, email, name);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: confirmRedirectUrl(next), data: { display_name: name } },
  });
  if (!error) {
    await setCodeStep("join", { email, name });
    redirect(joinUrl({ code: "1", sent: "1" }, next));
  }
  if (isCooldownError(error.message)) await toJoin({ ...onStep, error: "cooldown" }, next, email, name);
  console.error("sendSignUpCode: signInWithOtp failed", error.status, error.code);
  await toJoin({ ...onStep, error: "send_failed" }, next, email, name);
}

/**
 * Emails a sign-in link instead of a password confirmation, after replacing any password stored on
 * the unconfirmed account (0012), so no stranger's password can ride along (DEV-548). Fails closed.
 * The player sets a password on the account page once signed in. Lands on the same card as a send.
 */
async function sendLinkInstead(email: string, name: string, next: string, back: Record<string, string>) {
  if (!(await scrubUnconfirmedPassword(email))) await toJoin({ ...back, error: "send_failed" }, next, email, name);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: confirmRedirectUrl(next), data: { display_name: name } },
  });
  if (!error) return toJoin({ ...back, sent: "1", via: "password" }, next, email, name);
  if (isCooldownError(error.message)) await toJoin({ ...back, error: "cooldown" }, next, email, name);
  console.error("sendLinkInstead: signInWithOtp failed", error.status, error.code);
  await toJoin({ ...back, error: "send_failed" }, next, email, name);
}

/**
 * Sign-up with a password. Email confirmation stays on (owner's choice, 2026-11-16): the player
 * gets the "Take your seat" email and is signed in when they tap it, so this lands on the same
 * "check your inbox" card as the link sign-up.
 * The account is created server-side with admin.createUser, which refuses an email that already
 * exists in the same step, so no check-then-create race (DEV-548). Never public signUp here: for
 * an email with an unconfirmed account GoTrue keeps the first, possibly a stranger's, password
 * and its confirmation would make that password valid. Only an account this request created gets
 * the confirmation (auth.resend; another signUp in between cannot change its password, GoTrue
 * keeps the first). An email that already exists gets a sign-in link instead (after replacing any
 * stored password); the answer on screen is the same, so the form never reveals an account.
 */
export async function signUpWithPassword(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const name = String(formData.get("display_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const back: Record<string, string> = {};

  const nameCode = nameProblemCode(name);
  if (nameCode) await toJoin({ ...back, error: nameCode }, next, email, name);
  if (!EMAIL_PATTERN.test(email)) await toJoin({ ...back, error: "bad_email" }, next, email, name);
  const problem = passwordProblem(password);
  if (problem) await toJoin({ ...back, error: problem }, next, email, name);
  if (!(await linkRequestAllowed(email))) await toJoin({ ...back, error: "cooldown" }, next, email, name);

  let created = false;
  try {
    const { error } = await createServiceClient().auth.admin.createUser({
      email,
      password,
      email_confirm: false,
      user_metadata: { display_name: name },
    });
    if (error?.code === "email_exists") await sendLinkInstead(email, name, next, back);
    if (error) console.error("signUpWithPassword: createUser failed", error.status, error.code);
    created = !error;
  } catch (caught) {
    unstable_rethrow(caught); // the redirect from sendLinkInstead must go through
    console.error("signUpWithPassword: createUser threw", caught instanceof Error ? caught.name : "unknown");
  }
  if (!created) await toJoin({ ...back, error: "send_failed" }, next, email, name);

  // The account is ours and keeps this password; send its confirmation.
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: confirmRedirectUrl(next) } });
  if (!error) return toJoin({ ...back, sent: "1", via: "password" }, next, email, name);
  if (isCooldownError(error.message)) await toJoin({ ...back, error: "cooldown" }, next, email, name);
  console.error("signUpWithPassword: confirmation send failed", error.status, error.code);
  await toJoin({ ...back, error: "send_failed" }, next, email, name);
}

/**
 * "Resend" after a password sign-up. It does not resend the confirmation: that would confirm
 * whatever password is stored, and the server cannot tell whether the player or a stranger chose
 * it (DEV-548). It replaces the stored password and emails a sign-in link instead; the player sets
 * their password on the account page after tapping it (the card says so).
 */
export async function resendSignUpConfirmation(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const name = String(formData.get("display_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const back: Record<string, string> = { sent: "1", via: "password" };
  if (!EMAIL_PATTERN.test(email)) await toJoin({ ...back, error: "bad_email" }, next, email, name);
  if (!(await linkRequestAllowed(email))) await toJoin({ ...back, error: "cooldown" }, next, email, name);
  await sendLinkInstead(email, name, next, { ...back, resent: "1" });
}
