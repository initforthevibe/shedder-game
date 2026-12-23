// Delete-account contract (DEV-560), shared by POST /api/account/delete and the account page.
// Fixed codes and fixed messages only: raw database or auth text never reaches the page or the
// logs. Pure module.

/** Error codes the route answers with (`{ error: code }`). */
export const DELETE_ACCOUNT_ERRORS = {
  unauthorized: "Your session ended. Sign in again to delete your account.",
  forbidden: "That request did not come from this site. Reload the page and try again.",
  too_many: "Too many tries. Wait an hour and try again.",
  confirm_required: "Confirm that you want to delete your account.",
  delete_failed: "We could not delete your account. Nothing was deleted. Try again in a minute.",
  delete_incomplete:
    "Your games and rooms were cleaned up, but we could not finish deleting your account. Try again, or write to us and we will finish it.",
  network: "We could not reach the server. Check your connection and try again.",
} as const;

export type DeleteAccountErrorCode = keyof typeof DELETE_ACCOUNT_ERRORS;

/** The message for a known code; anything unknown reads as a plain failure. */
export function deleteAccountMessage(code: unknown): string {
  if (typeof code === "string" && Object.prototype.hasOwnProperty.call(DELETE_ACCOUNT_ERRORS, code)) {
    return DELETE_ACCOUNT_ERRORS[code as DeleteAccountErrorCode];
  }
  return DELETE_ACCOUNT_ERRORS.delete_failed;
}

/** The request body must be exactly `{ confirm: true }` (true, not "true" or 1). */
export function isDeleteConfirmed(body: unknown): boolean {
  return typeof body === "object" && body !== null && (body as Record<string, unknown>).confirm === true;
}

/** Where the player lands after deleting, and the notice the home page shows for it. */
export const ACCOUNT_DELETED_PATH = "/?account=deleted";
export const ACCOUNT_DELETED_NOTICE = "Your account was deleted.";

/** The home-page notice for a query value; null for anything but the one known value. */
export function accountNoticeFor(value: unknown): string | null {
  return value === "deleted" ? ACCOUNT_DELETED_NOTICE : null;
}

/** Whether an auth admin error means the user is already gone (a retry after a partial success). */
export function isUserAlreadyGone(error: { status?: number; code?: string } | null | undefined): boolean {
  return !!error && (error.status === 404 || error.code === "user_not_found");
}
