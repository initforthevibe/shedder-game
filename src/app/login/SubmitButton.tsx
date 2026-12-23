"use client";

import { useFormStatus } from "react-dom";
import { PillButton } from "@/components/ui/PillButton";

/**
 * A form's submit key with a pending label. `formAction` makes it post the same form to another
 * server action (the "Email me a link instead" key beside "Sign in"); `variant` keeps each
 * function its own colour.
 */
export function SubmitButton({
  label = "Send my link",
  pendingLabel = "Sending...",
  variant = "primary",
  formAction,
}: {
  label?: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary";
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  const { pending, action } = useFormStatus();
  // With two keys in one form, give each its own formAction: only the pressed one shows its pending label.
  const mine = pending && (formAction === undefined || action === formAction);
  return (
    <PillButton type="submit" variant={variant} formAction={formAction} disabled={pending} aria-busy={mine} className="w-full">
      {mine ? pendingLabel : label}
    </PillButton>
  );
}
