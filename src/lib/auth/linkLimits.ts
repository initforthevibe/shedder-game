import { headers } from "next/headers";
import { clientAddress } from "@/lib/clientAddress";
import { rateLimit } from "@/lib/game/api";
import { codeAttemptPlan } from "./emailCode";

/**
 * Whether another emailed link (sign-in, sign-up, reset, resend) may go out now: per client
 * address, and per email from that address. Never per email alone, so a stranger can't block the
 * owner's links; GoTrue's own per-email send cooldown keeps the inbox from flooding. Its own keys,
 * separate from the password limits, so a link always survives a password-guessing pause.
 */
export async function linkRequestAllowed(email: string): Promise<boolean> {
  const ip = clientAddress(await headers()) ?? "unknown";
  return (await rateLimit(`link-ip:${ip}`, 20, 600)) && (await rateLimit(`link:${email.toLowerCase()}:${ip}`, 5, 600));
}

/**
 * Whether a password sign-in may be tried now: per client address, per email from that address,
 * and a looser total per email (so guesses spread over many addresses still stop). Hitting the
 * total only pauses password sign-in; the emailed link still works, so the owner is never shut out.
 */
export async function passwordAttemptAllowed(email: string): Promise<boolean> {
  const ip = clientAddress(await headers()) ?? "unknown";
  const key = email.toLowerCase();
  return (
    (await rateLimit(`pw-login-ip:${ip}`, 30, 300)) &&
    (await rateLimit(`pw-login:${key}:${ip}`, 10, 300)) &&
    (await rateLimit(`pw-login-total:${key}`, 20, 900))
  );
}

/**
 * Whether a six-digit code may be tried now (plan in `codeAttemptPlan`): per client address and a
 * total per email, so a code cannot be guessed. Only pauses code entry; the link and password
 * keep working.
 */
export async function codeAttemptAllowed(email: string): Promise<boolean> {
  const ip = clientAddress(await headers()) ?? "unknown";
  for (const step of codeAttemptPlan(email, ip)) {
    if (!(await rateLimit(step.key, step.limit, step.windowSeconds))) return false;
  }
  return true;
}
