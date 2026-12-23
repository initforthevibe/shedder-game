// Password rules and GoTrue error recognition, shared by the join, login and password actions.
// Pure module: no Next, React or Supabase imports.

/** Minimum length (also set in the Supabase project, password_min_length). */
export const PASSWORD_MIN = 8;
/** bcrypt only reads the first 72 bytes, so longer passwords would silently be cut. */
export const PASSWORD_MAX = 72;

/** The error code for a password that cannot be used, or null when it is fine. */
export function passwordProblem(password: unknown): "password_short" | "password_long" | null {
  if (typeof password !== "string" || password.length < PASSWORD_MIN) return "password_short";
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return "password_long";
  return null;
}

/** Wrong email or password (GoTrue says "Invalid login credentials"). */
export function isInvalidCredentials(message: string): boolean {
  return /invalid login credentials/i.test(message);
}

/** Signed up with a password but never tapped the confirmation link. */
export function isEmailNotConfirmed(message: string): boolean {
  return /email not confirmed/i.test(message);
}

/** GoTrue rejected the password itself (too short, too weak, same as before). */
export function isWeakPassword(message: string): boolean {
  return /password/i.test(message) && /(at least|weak|should be|different from the old)/i.test(message);
}
