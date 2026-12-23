import { PillButton } from "@/components/ui/PillButton";
import { REASON_LABELS, type ReportKind, type ReportReason } from "@/lib/moderation/rules";

/** One open report as the moderator sees it. Text only: a note or message is never rendered as HTML. */
export interface ReportItem {
  id: string;
  kind: ReportKind;
  reason: ReportReason;
  note: string | null;
  messageText: string | null;
  createdAt: string | null;
  reporterName: string;
  reportedName: string;
}

/** The moderator's open reports (DEV-592), markup only: Mark handled or Dismiss per report. */
export function ReportsListView({
  items,
  busyId,
  error,
  onDecide,
}: {
  items: ReportItem[];
  busyId: string | null;
  error: string | null;
  onDecide: (id: string, status: "handled" | "dismissed") => void;
}) {
  return (
    <div>
      {items.length === 0 && <p className="mt-6 font-ft-body text-[16px] font-bold text-ft-ink/70">No open reports.</p>}
      <ul className="m-0 mt-4 flex list-none flex-col gap-4 p-0">
        {items.map((r) => (
          <li key={r.id} className="rounded-[18px] border-[3px] border-ft-ink bg-white/60 p-4 text-ft-ink">
            <p className="font-ft-display text-[20px] leading-tight">
              {REASON_LABELS[r.reason]}
              <span className="ml-2 font-ft-body text-[13px] font-bold text-ft-ink/65">{r.kind === "chat" ? "Chat message" : "Player"}</span>
            </p>
            <p className="mt-1 font-ft-body text-[15px] font-bold">
              {r.reporterName} reported {r.reportedName}
              {r.createdAt ? <span className="text-ft-ink/60"> on {r.createdAt.slice(0, 10)}</span> : null}
            </p>
            {r.messageText && (
              <p className="mt-2 break-words rounded-[12px] border-[2px] border-ft-ink bg-ft-cream px-3 py-2 font-ft-body text-[15px] leading-snug">
                <span className="block text-[12px] font-bold text-ft-ink/60">Message as reported</span>
                {r.messageText}
              </p>
            )}
            {r.note && <p className="mt-2 break-words font-ft-body text-[15px] leading-snug">Note: {r.note}</p>}
            <div className="mt-3 flex gap-3">
              <PillButton size="sm" variant="go" disabled={busyId === r.id} onClick={() => onDecide(r.id, "handled")} className="min-h-11 flex-1">
                Mark handled
              </PillButton>
              <PillButton size="sm" variant="secondary" disabled={busyId === r.id} onClick={() => onDecide(r.id, "dismissed")} className="min-h-11 flex-1">
                Dismiss
              </PillButton>
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 font-ft-body text-[15px] font-bold">
          {error}
        </p>
      )}
    </div>
  );
}
