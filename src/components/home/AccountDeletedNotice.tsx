"use client";

import { useSearchParams } from "next/navigation";
import { accountNoticeFor } from "@/lib/auth/deleteAccount";

/** "Your account was deleted." after /account's delete key sends the player home (?account=deleted). */
export function AccountDeletedNotice() {
  const notice = accountNoticeFor(useSearchParams().get("account"));
  if (!notice) return null;
  return (
    <div
      role="status"
      className="mx-auto mt-4 w-[calc(100%-2rem)] max-w-[34rem] rounded-[14px] border-[3px] border-ft-ink bg-ft-gold px-4 py-3 text-center font-ft-body text-[16px] font-bold text-ft-ink"
    >
      {notice}
    </div>
  );
}
