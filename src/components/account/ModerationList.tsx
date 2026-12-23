"use client";

import { useRef, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS } from "@/components/auth/fields";
import { uploadErrorMessage, type Decision } from "@/lib/avatarUpload";

export interface PendingPicture {
  profileId: string;
  token: string;
  name: string;
  at: string | null;
  /** Short-lived signed URL of the private file. */
  url: string;
}

/** The moderation queue: one card per pending picture with Approve and Reject. */
export function ModerationList({ initial }: { initial: PendingPicture[] }) {
  const [items, setItems] = useState(initial);
  const [busyToken, setBusyToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latch = useRef(false);

  async function decide(item: PendingPicture, decision: Decision) {
    if (latch.current) return;
    latch.current = true;
    setBusyToken(item.token);
    setError(null);
    try {
      const res = await fetch("/api/account/avatar-upload/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: item.profileId, token: item.token, decision }),
      });
      // 409: replaced or already decided meanwhile; either way it is off this list.
      if (res.ok || res.status === 409) {
        setItems((all) => all.filter((x) => x.token !== item.token));
      } else {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(uploadErrorMessage(json?.error));
      }
    } catch {
      setError(uploadErrorMessage("network"));
    } finally {
      latch.current = false;
      setBusyToken(null);
    }
  }

  if (items.length === 0) {
    return <p className="mt-6 font-ft-body text-[16px] font-bold">Nothing waiting. All caught up.</p>;
  }

  return (
    <div className="mt-6">
      {error && (
        <div role="alert" className={`${ERROR_CLASS} mb-4`}>
          {error}
        </div>
      )}
      <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.token}
            className="flex flex-col items-center gap-3 rounded-[16px] border-[3px] border-ft-ink bg-ft-face p-4"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.url}
              alt={`Picture uploaded by ${item.name}`}
              width={192}
              height={192}
              className="h-48 w-48 rounded-full border-[3px] border-ft-ink object-cover"
            />
            <p className="break-words text-center font-ft-display text-[20px] leading-tight">{item.name}</p>
            {item.at && (
              <p className="font-ft-body text-[13px] font-medium text-ft-ink/60">
                {new Date(item.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            )}
            <div className="flex gap-3">
              <PillButton variant="go" size="sm" onClick={() => void decide(item, "approve")} disabled={busyToken !== null}>
                Approve
              </PillButton>
              <PillButton variant="danger" size="sm" onClick={() => void decide(item, "reject")} disabled={busyToken !== null}>
                Reject
              </PillButton>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
