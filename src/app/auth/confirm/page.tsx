import { AuthCard } from "@/components/auth/AuthCard";
import { PillButton } from "@/components/ui/PillButton";
import { safeNextPath, withNext } from "@/lib/auth/nextPath";
import { verifyMagicLink } from "./actions";
import { ConfirmButton } from "./ConfirmButton";

interface ConfirmPageProps {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}

/**
 * Magic-link interstitial: email-client link scanners GET this page but never
 * click the button, so the one-time token is only consumed by a human POST.
 */
export default async function ConfirmPage({ searchParams }: ConfirmPageProps) {
  const { token_hash, type, next: rawNext } = await searchParams;
  const next = safeNextPath(rawNext);

  if (token_hash && type) {
    return (
      <AuthCard title="One more tap" lede="Confirm it is really you and take your seat.">
        <form action={verifyMagicLink}>
          <input type="hidden" name="token_hash" value={token_hash} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="next" value={next} />
          <ConfirmButton />
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Broken link" lede="This link is missing its token. Request a fresh one.">
      <PillButton href={withNext("/login", next)} className="w-full">
        Back to sign in
      </PillButton>
    </AuthCard>
  );
}
