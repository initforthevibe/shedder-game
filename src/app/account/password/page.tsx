import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { ERROR_CLASS, INPUT_CLASS, LABEL_CLASS } from "@/components/auth/fields";
import { accountErrorMessage } from "@/lib/auth/accountErrors";
import { createClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/app/login/SubmitButton";
import { updatePassword } from "./actions";

interface PasswordPageProps {
  searchParams: Promise<{ error?: string; reset?: string }>;
}

/** Set or change your password; also where a "Forgot password?" link ends. */
export default async function PasswordPage({ searchParams }: PasswordPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/password");

  const params = await searchParams;
  const error = accountErrorMessage(params.error);
  const reset = params.reset === "1";

  return (
    <AuthCard
      title={reset ? "Pick a new password" : "Your password"}
      lede={reset ? "You are signed in. Choose the password you will use from now on." : "Set a password to sign in without waiting for an email."}
    >
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {error}
        </div>
      )}
      <form action={updatePassword} className="space-y-5">
        {reset && <input type="hidden" name="reset" value="1" />}
        {/* Lets password managers file the new password under the right account. */}
        <input type="email" name="username" autoComplete="username" defaultValue={user.email ?? ""} readOnly hidden />
        <div>
          <label htmlFor="password" className={LABEL_CLASS}>
            New password <span className="font-medium text-ft-ink/60">(at least 8 characters)</span>
          </label>
          <input id="password" name="password" type="password" autoComplete="new-password" required className={INPUT_CLASS} />
        </div>
        <SubmitButton label="Save password" pendingLabel="Saving..." />
      </form>
    </AuthCard>
  );
}
