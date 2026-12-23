"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath, withNext } from "@/lib/auth/nextPath";
import {
  EMAIL_PATTERN,
  confirmRedirectUrl,
  isCooldownError,
} from "@/lib/auth/magicLink";
import { isEmailNotConfirmed, isInvalidCredentials } from "@/lib/auth/password";
import { signedInDestination } from "@/lib/auth/signedInDestination";
import { scrubUnconfirmedPassword } from "@/lib/auth/unconfirmedPassword";
import { codeAttemptAllowed, linkRequestAllowed, passwordAttemptAllowed } from "@/lib/auth/linkLimits";
import { codeErrorFor, parseEmailCode } from "@/lib/auth/emailCode";
import { markJoined } from "@/lib/auth/onboarding";
import { clearCodeStep, setCodeStep } from "@/lib/auth/codeStepCookie";
import { clearJoinFlash } from "@/lib/auth/joinFlashCookie";

function loginUrl(params: Record<string, string>, next: string): string {
  return withNext(`/login?${new URLSearchParams(params).toString()}`, next);
}

export async function sendMagicLink(formData: FormData) {
  // The hidden field is untrusted input: validate it again here.
  const next = safeNextPath(formData.get("next"));
  const email = String(formData.get("email") ?? "").trim();
  if (!EMAIL_PATTERN.test(email)) {
    redirect(loginUrl({ error: "bad_email" }, next));
  }
  if (!(await linkRequestAllowed(email))) redirect(loginUrl({ error: "cooldown" }, next));
  // The link confirms an unconfirmed email: first make sure no stranger's password rides along
  // (0012). Fails closed: no link without it.
  if (!(await scrubUnconfirmedPassword(email))) redirect(loginUrl({ error: "send_failed" }, next));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: confirmRedirectUrl(next) },
  });
  if (!error) redirect(loginUrl({ sent: "1" }, next));
  if (isCooldownError(error.message)) {
    redirect(loginUrl({ error: "cooldown" }, next));
  }
  console.error("sendMagicLink: signInWithOtp failed", error.message);
  redirect(loginUrl({ error: "send_failed" }, next));
}

/**
 * "Email me a code": the same send as the link (same account creation, same guards) but the page
 * then shows the code step, so sign-in can finish where it started (an iOS app webview loses the
 * session a link opens in Safari). The one email carries both the link and the code.
 * Which `type` verifies it: see verifyEmailCode.
 */
export async function sendLoginCode(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const email = String(formData.get("email") ?? "").trim();
  // Who the code step is for lives in a short-lived cookie (setCodeStep), never in the URL. An
  // error stays on the code step only when the request came from it (resend=1).
  const onStep: Record<string, string> = formData.get("resend") === "1" ? { code: "1" } : {};
  if (!EMAIL_PATTERN.test(email)) redirect(loginUrl({ ...onStep, error: "bad_email" }, next));
  if (!(await linkRequestAllowed(email))) redirect(loginUrl({ ...onStep, error: "cooldown" }, next));
  // The email confirms an unconfirmed address (link and code alike): replace any stranger's
  // password first (0012). Fails closed: nothing is sent without it.
  if (!(await scrubUnconfirmedPassword(email))) redirect(loginUrl({ ...onStep, error: "send_failed" }, next));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: confirmRedirectUrl(next) },
  });
  if (!error) {
    await setCodeStep("login", { email, name: "" });
    redirect(loginUrl({ code: "1", sent: "1" }, next));
  }
  if (isCooldownError(error.message)) redirect(loginUrl({ ...onStep, error: "cooldown" }, next));
  console.error("sendLoginCode: signInWithOtp failed", error.status, error.code);
  redirect(loginUrl({ ...onStep, error: "send_failed" }, next));
}

/**
 * Finishes an emailed-code sign-in or sign-up, from /login or /join (`from`, whitelisted).
 * Order: shape check (no network), then the attempt limit, then `verifyOtp`. Server-side, so the
 * session cookies are set like the other sign-in actions, and the end is the same
 * `signedInDestination` (new players to /welcome). The code is never logged or put in a URL; an
 * error goes back to the code step with a fixed message.
 *
 * `type: "email"`: in GoTrue and supabase-js `email` verifies a magic-link OTP and a signup OTP
 * alike (it tries both), and `signInWithOtp` sends exactly one of those two for any email (an
 * existing account gets magiclink, a new one signup), so one type covers sign-in and sign-up.
 */
export async function verifyEmailCode(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const email = String(formData.get("email") ?? "").trim();
  const from = formData.get("from") === "join" ? "join" : "login";
  // Only non-personal params: the email and name stay in the POST body and the step cookie.
  const back = (error: string): string => withNext(`/${from}?code=1&error=${error}`, next);
  if (!EMAIL_PATTERN.test(email)) redirect(withNext(`/${from}?error=bad_email`, next));
  const token = parseEmailCode(formData.get("token"));
  if (!token) redirect(back("code_shape"));
  if (!(await codeAttemptAllowed(email))) redirect(back("code_too_many"));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    const code = codeErrorFor(error);
    if (code === "sign_in_failed") console.error("verifyEmailCode failed", error.status, error.code);
    redirect(back(code));
  }
  await clearCodeStep(from);
  if (from === "join") await clearJoinFlash();
  redirect(markJoined(await signedInDestination(supabase, data.user?.id, next, "verifyEmailCode")));
}

/** "Back" on the code step: forgets the step (its cookie) and returns to the plain form. */
export async function leaveCodeStep(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const from = formData.get("from") === "join" ? "join" : "login";
  await clearCodeStep(from);
  if (from === "join") await clearJoinFlash();
  redirect(withNext(`/${from}`, next));
}

/**
 * Email + password sign-in. Wrong email and wrong password get the same message, so the form
 * never reveals whether an account exists. Rate-limited per email on top of GoTrue's own limit.
 * The password is never logged or put in a URL.
 */
export async function signInWithPassword(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!EMAIL_PATTERN.test(email)) redirect(loginUrl({ error: "bad_email" }, next));
  if (password.length === 0) redirect(loginUrl({ error: "bad_login" }, next));
  if (!(await passwordAttemptAllowed(email))) redirect(loginUrl({ error: "too_many_tries" }, next));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (isInvalidCredentials(error.message)) redirect(loginUrl({ error: "bad_login" }, next));
    if (isEmailNotConfirmed(error.message)) redirect(loginUrl({ error: "not_confirmed" }, next));
    if (error.status === 429) redirect(loginUrl({ error: "too_many_tries" }, next));
    console.error("signInWithPassword failed", error.status, error.code);
    redirect(loginUrl({ error: "sign_in_failed" }, next));
  }
  redirect(await signedInDestination(supabase, data.user?.id, next, "signInWithPassword"));
}

/**
 * "Forgot password?": emails a recovery link (the recovery template points at /auth/confirm,
 * which signs the player in and opens /account/password). Same answer whether or not the
 * email has an account.
 */
export async function sendPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!EMAIL_PATTERN.test(email)) redirect("/login/reset?error=bad_email");
  if (!(await linkRequestAllowed(email))) redirect("/login/reset?error=cooldown");
  // The recovery link confirms an unconfirmed email too (0012). Fails closed.
  if (!(await scrubUnconfirmedPassword(email))) redirect("/login/reset?error=reset_failed");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: confirmRedirectUrl("/account/password"),
  });
  if (!error) redirect("/login/reset?sent=1");
  if (isCooldownError(error.message)) redirect("/login/reset?error=cooldown");
  console.error("sendPasswordReset failed", error.status, error.code);
  redirect("/login/reset?error=reset_failed");
}
