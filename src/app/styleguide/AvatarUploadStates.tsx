"use client";

import { AvatarUploadView } from "@/components/account/AvatarUploadView";
import { UPLOAD_ERRORS } from "@/lib/avatarUpload";

const noop = () => {};

const CASES: { label: string; status: string | null; previewUrl: string | null; error?: string; moderation?: boolean }[] = [
  { label: "No upload", status: null, previewUrl: null },
  { label: "Waiting for review (owner sees it)", status: "pending", previewUrl: "/avatars/frog.webp" },
  { label: "Approved", status: "approved", previewUrl: "/avatars/frog.webp" },
  { label: "Not approved", status: "rejected", previewUrl: null },
  { label: "Upload failed", status: null, previewUrl: null, error: UPLOAD_ERRORS.bad_image },
  { label: "Moderator", status: null, previewUrl: null, moderation: true },
];

/** "Your own picture" on the account page in every state, drawn with sample props. */
export function AvatarUploadStates() {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {CASES.map((c) => (
        <div key={c.label}>
          <p className="mb-2 font-ft-body text-[14px] font-bold text-ft-text">{c.label}</p>
          <div className="rounded-[24px] border-[3px] border-ft-ink bg-ft-cream px-6 pb-6 text-ft-ink shadow-[5px_6px_0_#0d0624]">
            <AvatarUploadView
              status={c.status}
              previewUrl={c.previewUrl}
              busy={false}
              error={c.error ?? null}
              onPick={noop}
              onRemove={noop}
              moderationHref={c.moderation ? "#" : undefined}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
