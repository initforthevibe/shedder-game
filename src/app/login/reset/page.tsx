import Link from "next/link";
import { AuthCard } from "@/components/auth/AuthCard";
import { ERROR_CLASS, INPUT_CLASS, LABEL_CLASS, LINK_CLASS } from "@/components/auth/fields";
import { authErrorMessage } from "@/lib/auth/authErrors";
import { sendPasswordReset } from "../actions";
import { SubmitButton } from "../SubmitButton";

interface ResetPageProps {
  searchParams: Promise<{ sent?: string; error?: string }>;
}

/** "Forgot password?": emails a link that signs you in and asks for a new password. */
export default async function ResetPasswordPage({ searchParams }: ResetPageProps) {
  const params = await searchParams;
  const error = authErrorMessage(params.error);

  return (
    <AuthCard title="Forgot your password?" lede="We email you a link. Tap it and pick a new password.">
      {params.sent && (
        <div role="status" className="mb-5 rounded-[14px] border-[3px] border-ft-ink bg-ft-gold px-4 py-3 font-ft-body text-[16px] font-bold">
          Check your inbox. If that email has an account, the link is on its way.
        </div>
      )}
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {error}
        </div>
      )}
      <form action={sendPasswordReset} className="space-y-5">
        <div>
          <label htmlFor="email" className={LABEL_CLASS}>
            Email
          </label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" className={INPUT_CLASS} />
        </div>
        <SubmitButton label="Send me a reset link" pendingLabel="Sending..." />
      </form>
      <p className="mt-6 text-center">
        <Link href="/login" className={LINK_CLASS}>
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
