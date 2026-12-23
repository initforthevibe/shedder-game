"use client";

import { useId } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { MAX_NOTE, REASON_LABELS, REPORT_REASONS, type ReportReason } from "@/lib/moderation/rules";

export type ReportStatus = "idle" | "sending" | "done" | "error" | "slow";

/**
 * The report sheet's content (DEV-592), markup only so the style guide can show every state: a
 * fixed list of reasons, an optional note, a "Block this player too" switch and the confirmation.
 * It sits inline (in the profile popup, the profile page or in place of the chat feed), never as a
 * second dialog on top of another one. Every key is at least 44px tall.
 */
export function ReportPanelView({
  name,
  chatText,
  reason,
  onReason,
  note,
  onNote,
  blockToo,
  onBlockToo,
  status,
  blockedAlso,
  onSubmit,
  onCancel,
}: {
  name: string;
  /** The message being reported, for a chat report (shown quoted so the player sees what goes in). */
  chatText?: string | null;
  reason: ReportReason | null;
  onReason: (r: ReportReason) => void;
  note: string;
  onNote: (t: string) => void;
  blockToo: boolean;
  onBlockToo: (on: boolean) => void;
  status: ReportStatus;
  /** The report went in together with a block. */
  blockedAlso: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const noteId = useId();
  if (status === "done") {
    return (
      <div role="status" className="flex w-full flex-col items-stretch gap-3 text-left" data-report-state="done">
        <p className="font-ft-display text-[20px] leading-tight">Thanks, we will take a look.</p>
        {blockedAlso && (
          <p className="font-ft-body text-[15px] font-bold leading-snug">
            You will not see {name}&rsquo;s chat any more. You can undo this under Account.
          </p>
        )}
        <PillButton size="sm" variant="secondary" onClick={onCancel} className="min-h-11 w-full">
          Close
        </PillButton>
      </div>
    );
  }
  const sending = status === "sending";
  return (
    <div className="flex w-full flex-col gap-3 text-left" data-report-state={status}>
      <h3 className="font-ft-display text-[20px] font-normal leading-tight">Report {name}</h3>
      {chatText && (
        <p className="break-words rounded-[14px] border-[3px] border-ft-ink bg-ft-cream px-3 py-2 font-ft-body text-[15px] leading-snug text-ft-ink">
          &ldquo;{chatText}&rdquo;
        </p>
      )}
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1.5 font-ft-body text-[14px] font-bold opacity-80">What is wrong?</legend>
        {REPORT_REASONS.map((r) => (
          <label
            key={r}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[14px] border-[3px] border-ft-ink px-3 py-2 font-ft-body text-[16px] font-bold text-ft-ink ${
              reason === r ? "bg-ft-gold" : "bg-ft-cream"
            }`}
          >
            <input
              type="radio"
              name="report-reason"
              value={r}
              checked={reason === r}
              onChange={() => onReason(r)}
              className="size-5 flex-none accent-[#1a1340]"
            />
            {REASON_LABELS[r]}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor={noteId} className="font-ft-body text-[14px] font-bold opacity-80">
          Add a note (optional)
        </label>
        <textarea
          id={noteId}
          value={note}
          onChange={(e) => onNote(e.target.value)}
          maxLength={MAX_NOTE}
          rows={3}
          className="w-full resize-none rounded-[14px] border-[3px] border-ft-ink bg-ft-cream px-3 py-2 font-ft-body text-[16px] text-ft-ink outline-none focus-visible:shadow-[0_0_0_3px_#f6eed6,0_0_0_6px_#1a1340]"
        />
        <span className="self-end font-ft-body text-[12px] font-bold opacity-70">
          {note.length} / {MAX_NOTE}
        </span>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-ft-body text-[16px] font-bold">
        <input
          type="checkbox"
          checked={blockToo}
          onChange={(e) => onBlockToo(e.target.checked)}
          className="size-5 flex-none accent-[#1a1340]"
        />
        Block this player too
      </label>
      <p className="-mt-2 font-ft-body text-[13px] font-medium leading-snug opacity-75">
        You will not see their chat. You can still be at the same table.
      </p>
      {status === "error" && (
        <p role="alert" className="font-ft-body text-[15px] font-bold">
          Something went wrong. Try again.
        </p>
      )}
      {status === "slow" && (
        <p role="alert" className="font-ft-body text-[15px] font-bold">
          You have sent a lot of reports. Try again in a while.
        </p>
      )}
      <div className="flex gap-3">
        <PillButton size="sm" variant="secondary" onClick={onCancel} disabled={sending} className="min-h-11 flex-1">
          Cancel
        </PillButton>
        <PillButton size="sm" variant="danger" onClick={onSubmit} disabled={sending || reason === null} className="min-h-11 flex-1">
          {sending ? "Sending" : "Send report"}
        </PillButton>
      </div>
    </div>
  );
}
