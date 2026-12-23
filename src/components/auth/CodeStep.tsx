import { ERROR_CLASS, INPUT_CLASS, LABEL_CLASS, LINK_CLASS } from "@/components/auth/fields";
import { SubmitButton } from "@/app/login/SubmitButton";
import { leaveCodeStep, verifyEmailCode } from "@/app/login/actions";

/**
 * The "type your code" step of an emailed-code sign-in or sign-up, shown on /login and /join
 * (DEV-562). Sign in verifies on the server (`verifyEmailCode`); Resend posts the same form to the
 * page's own send action. The code is typed here, never carried in a URL.
 */
export function CodeStep({
  from,
  email,
  name,
  next,
  error,
  resend,
}: {
  from: "login" | "join";
  email: string;
  /** The player name (join only), sent back on Resend so a new account keeps it. */
  name?: string;
  next: string;
  error: string | null;
  resend: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <>
      <p className="mb-6 break-all rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-4 py-3 font-ft-body text-[18px] font-bold">
        {email}
      </p>
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {error}
        </div>
      )}
      <form action={verifyEmailCode} className="space-y-5">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="from" value={from} />
        <input type="hidden" name="resend" value="1" />
        <input type="hidden" name="email" value={email} />
        {name !== undefined && <input type="hidden" name="display_name" value={name} />}
        <div>
          <label htmlFor="token" className={LABEL_CLASS}>
            6-digit code
          </label>
          <input
            id="token"
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            autoFocus
            placeholder="123456"
            className={`${INPUT_CLASS} text-center font-ft-display text-[32px] tracking-[0.3em]`}
          />
        </div>
        <div className="space-y-3">
          <SubmitButton label="Sign in" pendingLabel="Signing in..." formAction={verifyEmailCode} />
          <SubmitButton label="Send a new code" pendingLabel="Sending..." variant="secondary" formAction={resend} />
        </div>
      </form>
      <form action={leaveCodeStep} className="mt-6 text-center">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="from" value={from} />
        <button type="submit" className={LINK_CLASS}>
          Back
        </button>
      </form>
    </>
  );
}
