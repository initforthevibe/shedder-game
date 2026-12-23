"use client";

import { useFormStatus } from "react-dom";
import { PillButton } from "@/components/ui/PillButton";

export function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <PillButton type="submit" disabled={pending} aria-busy={pending} className="w-full">
      {pending ? "Taking your seat..." : "Take my seat"}
    </PillButton>
  );
}
