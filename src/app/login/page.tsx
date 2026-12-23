import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { ERROR_CLASS, INPUT_CLASS, LABEL_CLASS, LINK_CLASS } from "@/components/auth/fields";
import { authErrorMessage } from "@/lib/auth/authErrors";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath, withNext } from "@/lib/auth/nextPath";
import { readCodeStep } from "@/lib/auth/codeStepCookie";
import { CodeStep } from "@/components/auth/CodeStep";
import { sendLoginCode, sendMagicLink, signInWithPassword } from "./actions";
import { SubmitButton } from "./SubmitButton";
import { PasskeySignIn } from "@/components/auth/PasskeySignIn";

interface LoginPageProps {
  searchParams: Promise<{ sent?: string; error?: string; next?: string; code?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const sent = Boolean(params.sent);
  const error = authErrorMessage(params.error);
  const next = safeNextPath(params.next);
  // Already signed in: skip the form. safeNextPath never returns /join or /login, so no loop.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(next);

  // The code step: after "Email me a code" (or a wrong code), on this same page.
  // Who it is for comes from a short-lived cookie, never the URL. Missing or expired: the plain
  // form with a fixed message.
  const step = params.code ? await readCodeStep() : null;
  const stepError = params.code && !step ? authErrorMessage("code_expired") : null;
  if (step) {
    const email = step.email;
    return (
      <AuthCard title="Enter your code" lede="We emailed you a 6-digit code. Type it here to sign in.">
        {sent && !error && (
          <div
            role="status"
            className="mb-5 rounded-[14px] border-[3px] border-ft-ink bg-ft-gold px-4 py-3 font-ft-body text-[16px] font-bold"
          >
            Check your inbox for the code.
          </div>
        )}
        <CodeStep from="login" email={email} next={next} error={error} resend={sendLoginCode} />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Welcome back" lede="Sign in with your password, or we email you a code or a link.">
      {sent && (
        <div
          role="status"
          className="mb-5 rounded-[14px] border-[3px] border-ft-ink bg-ft-gold px-4 py-3 font-ft-body text-[16px] font-bold"
        >
          Check your inbox. Tap the link to sign in.
        </div>
      )}
      {(error ?? stepError) && (
        <div role="alert" className={ERROR_CLASS}>
          {error ?? stepError}
        </div>
      )}
      <form action={signInWithPassword} className="space-y-5">
        <input type="hidden" name="next" value={next} />
        <div>
          <label htmlFor="email" className={LABEL_CLASS}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username webauthn"
            required
            placeholder="you@example.com"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="password" className={LABEL_CLASS}>
              Password
            </label>
            <Link href="/login/reset" className={`${LINK_CLASS} text-[14px]!`}>
              Forgot password?
            </Link>
          </div>
          {/* Not required: "Email me a link instead" posts the same form without one. */}
          <input id="password" name="password" type="password" autoComplete="current-password" className={INPUT_CLASS} />
        </div>
        <div className="space-y-3">
          <SubmitButton label="Sign in" pendingLabel="Signing in..." formAction={signInWithPassword} />
          <SubmitButton label="Email me a code" pendingLabel="Sending..." variant="secondary" formAction={sendLoginCode} />
          <SubmitButton label="Email me a link instead" pendingLabel="Sending..." variant="secondary" formAction={sendMagicLink} />
        </div>
      </form>
      <PasskeySignIn next={next} />
      <p className="mt-6 text-center">
        <Link href={withNext("/join", next)} className={LINK_CLASS}>
          New here? Create a player
        </Link>
      </p>
    </AuthCard>
  );
}
