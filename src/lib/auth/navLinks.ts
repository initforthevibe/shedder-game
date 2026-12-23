// Where the nav's sign-in and create-account links go (DEV-598). Pure: no Next, React or Supabase.
// Signing in from the nav should bring you back to the page you were on, not to /play (the default
// destination, which is the create-a-room screen), so the current path rides along as `next`.
import { withNext } from "./nextPath";

/** The sign-in link for a page at `pathname`. `safeNextPath` inside `withNext` drops anything unsafe. */
export function signInHref(pathname: string | null | undefined): string {
  return withNext("/login", pathname ?? "/");
}

/** The create-account link for a page at `pathname`. */
export function createAccountHref(pathname: string | null | undefined): string {
  return withNext("/join", pathname ?? "/");
}
