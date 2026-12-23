import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { ERROR_CLASS, INPUT_CLASS, LABEL_CLASS, LINK_CLASS } from "@/components/auth/fields";
import { authErrorMessage } from "@/lib/auth/authErrors";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath, withNext } from "@/lib/auth/nextPath";
import { SubmitButton } from "@/app/login/SubmitButton";
import { TrackedForm } from "@/components/analytics/TrackedForm";
import { readCodeStep } from "@/lib/auth/codeStepCookie";
import { readJoinFlash } from "@/lib/auth/joinFlashCookie";
import { EMAIL_PATTERN } from "@/lib/auth/magicLink";
import { CodeStep } from "@/components/auth/CodeStep";
import { resendSignUpConfirmation, sendSignUpCode, sendSignUpLink, signUpWithPassword, startOverJoin } from "./actions";

interface JoinPageProps {
  searchParams: Promise<{
    sent?: string;
    /** "1" on the code step (after "Email me a code"). */
    code?: string;
    error?: string;
    next?: string;
    /** "password" when the sign-up chose a password: Resend then sends a sign-in link (DEV-548). */
    via?: string;
    /** "1" after that Resend: the password must be set again once signed in. */
    resent?: string;
  }>;
}

export default async function JoinPage({ searchParams }: JoinPageProps) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  // Already signed in: skip the form. safeNextPath never returns /join or /login, so no loop.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(next);

  // The code step: after "Email me a code" (or a wrong code), on this same page. Who it is for
  // comes from a short-lived cookie, never the URL. Missing or expired: the plain form with a
  // fixed message.
  const step = params.code ? await readCodeStep() : null;
  const error = authErrorMessage(params.error) ?? (params.code && !step ? authErrorMessage("code_expired") : null);
  // The email and name the player typed come back from a short-lived cookie (DEV-564), never the
  // URL, and only right after a post (an error or the sent card): a fresh /join starts empty.
  const flash = params.sent || params.error ? await readJoinFlash() : null;
  const name = flash?.name ?? "";
  const email = flash?.email ?? "";

  if (step) {
    return (
      <AuthCard step={2} title="Enter your code" lede="We emailed you a 6-digit code. Type it here to confirm it is yours and take your seat.">
        <CodeStep from="join" email={step.email} name={step.name} next={next} error={authErrorMessage(params.error)} resend={sendSignUpCode} />
      </AuthCard>
    );
  }

  if (params.sent && EMAIL_PATTERN.test(email)) {
    return (
      <AuthCard step={2} title="Check your inbox" lede="Tap the link in the email to confirm it is yours and take your seat.">
        <p className="mb-6 break-all rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-4 py-3 font-ft-body text-[18px] font-bold">
          {email}
        </p>
        {params.resent === "1" && !error && (
          <p className="mb-6 font-ft-body text-[16px]">
            We sent a new sign-in link. For your safety it does not carry your password: once you are in, set it again
            under Account.
          </p>
        )}
        {error && (
          <div role="alert" className={ERROR_CLASS}>
            {error}
          </div>
        )}
        <form action={params.via === "password" ? resendSignUpConfirmation : sendSignUpLink}>
          <input type="hidden" name="resend" value="1" />
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="display_name" value={name} />
          <input type="hidden" name="email" value={email} />
          <SubmitButton label="Resend" pendingLabel="Sending..." />
        </form>
        <form action={startOverJoin} className="mt-6 text-center">
          <input type="hidden" name="next" value={next} />
          <button type="submit" className={LINK_CLASS}>
            Wrong address? Start over
          </button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard step={1} title="Who's playing?">
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {error}
        </div>
      )}
      <TrackedForm event="signup_started" action={signUpWithPassword} className="space-y-5">
        <input type="hidden" name="next" value={next} />
        <div>
          <label htmlFor="display_name" className={LABEL_CLASS}>
            Player name
          </label>
          <input
            id="display_name"
            name="display_name"
            type="text"
            autoComplete="nickname"
            required
            maxLength={24}
            defaultValue={name}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="email" className={LABEL_CLASS}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={email}
            placeholder="you@example.com"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="password" className={LABEL_CLASS}>
            Password <span className="font-medium text-ft-ink/60">(at least 8 characters)</span>
          </label>
          {/* Not required: "Email me a link instead" posts the same form without one. */}
          <input id="password" name="password" type="password" autoComplete="new-password" className={INPUT_CLASS} />
        </div>
        <div className="space-y-3">
          <SubmitButton label="Create my player" pendingLabel="Creating..." formAction={signUpWithPassword} />
          <SubmitButton label="Email me a code" pendingLabel="Sending..." variant="secondary" formAction={sendSignUpCode} />
          <SubmitButton label="Email me a link instead" pendingLabel="Sending..." variant="secondary" formAction={sendSignUpLink} />
        </div>
      </TrackedForm>
      <p className="mt-5 text-center font-ft-body text-[14px] leading-snug text-ft-ink/70">
        By creating a player you agree to the{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-ft-blue">
          Terms
        </Link>{" "}
        and the{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-ft-blue">
          Privacy policy
        </Link>
        .
      </p>
      <p className="mt-4 text-center">
        <Link href={withNext("/login", next)} className={LINK_CLASS}>
          Already playing? Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
