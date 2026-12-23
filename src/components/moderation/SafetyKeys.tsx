import { PillButton } from "@/components/ui/PillButton";

/**
 * The Report and Block keys with their one-line copy (DEV-592), markup only. Blocking is honest about
 * its limit: it hides chat on this device's side, it does not remove anyone from the room or game.
 * The keys are secondary (cream) so they never compete with Follow; both at least 44px tall.
 */
export function SafetyKeys({
  name,
  blocked,
  busy,
  notice,
  onReport,
  onToggleBlock,
}: {
  name: string;
  blocked: boolean;
  busy: boolean;
  notice: string | null;
  onReport: () => void;
  onToggleBlock: () => void;
}) {
  return (
    <div className="flex w-full flex-col gap-2" data-safety-state={blocked ? "blocked" : "open"}>
      <div className="flex gap-3">
        <PillButton size="sm" variant="secondary" onClick={onReport} aria-label={`Report ${name}`} className="min-h-11 flex-1">
          Report
        </PillButton>
        <PillButton
          size="sm"
          variant="secondary"
          onClick={onToggleBlock}
          disabled={busy}
          aria-pressed={blocked}
          aria-label={blocked ? `Unblock ${name}` : `Block ${name}`}
          className="min-h-11 flex-1"
        >
          {blocked ? "Unblock" : "Block"}
        </PillButton>
      </div>
      <p className="text-center font-ft-body text-[13px] font-medium leading-snug opacity-75">
        {blocked
          ? "Blocked. You will not see their chat. You can still be at the same table."
          : "Blocking hides their chat. You can still be at the same table."}
      </p>
      {notice && (
        <p role="alert" className="text-center font-ft-body text-[14px] font-bold">
          {notice}
        </p>
      )}
    </div>
  );
}
