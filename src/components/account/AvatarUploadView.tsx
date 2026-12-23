import { PillButton } from "@/components/ui/PillButton";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { ERROR_CLASS } from "@/components/auth/fields";
import { ownerStatusLabel } from "@/lib/avatarUpload";

const PILL_COLOUR: Record<string, string> = {
  pending: "bg-ft-gold",
  approved: "bg-ft-teal",
  rejected: "bg-ft-red text-ft-cream",
};

/** The little sticker that says where an uploaded picture stands. */
export function UploadStatusPill({ status }: { status: string | null }) {
  const label = ownerStatusLabel(status);
  if (!label || !status) return null;
  return (
    <span
      className={`inline-block rounded-full border-[3px] border-ft-ink px-3 py-0.5 font-ft-body text-[14px] font-bold leading-snug text-ft-ink ${PILL_COLOUR[status] ?? ""}`}
    >
      {label}
    </span>
  );
}

/**
 * "Your own picture" on the account page, presentational: the container owns the file input and
 * the requests. `previewUrl` is the owner's own file (signed while pending, public once approved).
 */
export function AvatarUploadView({
  status,
  previewUrl,
  busy,
  error,
  onPick,
  onRemove,
  moderationHref,
}: {
  status: string | null;
  previewUrl: string | null;
  busy: boolean;
  error: string | null;
  /** Opens the file picker. */
  onPick: () => void;
  onRemove: () => void;
  /** Shown to moderators only. */
  moderationHref?: string;
}) {
  const hint =
    status === "pending"
      ? "Only you can see it until it is approved. Everyone else sees your character."
      : status === "approved"
        ? "Everyone at your tables sees this picture."
        : status === "rejected"
          ? "That one was not approved, so everyone still sees your character. Try another picture."
          : "Use your own picture instead of a character. We check it before anyone else sees it.";

  return (
    <section aria-labelledby="own-picture-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="own-picture-title" className="font-ft-display text-[26px] font-normal leading-none">
        Your own picture
      </h2>
      <div className="mt-4 flex items-center gap-4">
        {previewUrl && status !== "rejected" ? (
          <AvatarRing src={previewUrl} alt="Your uploaded picture" size={72} />
        ) : (
          <span
            aria-hidden="true"
            className="grid h-[72px] w-[72px] flex-none place-items-center rounded-full border-[3px] border-dashed border-ft-ink/40 font-ft-display text-[28px] text-ft-ink/40"
          >
            +
          </span>
        )}
        <div className="min-w-0">
          <UploadStatusPill status={status} />
          <p className="mt-1 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/75">{hint}</p>
        </div>
      </div>
      {error && (
        <div role="alert" className={`${ERROR_CLASS} mt-4`}>
          {error}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <PillButton variant="secondary" size="sm" onClick={onPick} disabled={busy} aria-busy={busy}>
          {busy ? "Uploading" : status ? "Choose another picture" : "Upload a picture"}
        </PillButton>
        {status && (
          <PillButton variant="secondary" size="sm" onClick={onRemove} disabled={busy}>
            Remove it
          </PillButton>
        )}
        {moderationHref && (
          <PillButton href={moderationHref} variant="secondary" size="sm">
            Review pictures
          </PillButton>
        )}
      </div>
    </section>
  );
}
