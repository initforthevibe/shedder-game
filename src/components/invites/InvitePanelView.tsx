import { useId, type Ref } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { CARD_CLASS, INPUT_CLASS } from "@/components/auth/fields";
import { mailtoUrl, smsUrl, telegramUrl, whatsappUrl, type InviteKind, type InviteMessage } from "@/lib/invites/share";
import { QrCode } from "./QrCode";

export type InviteVia = "native" | "copy" | "whatsapp" | "sms" | "email" | "telegram" | "qr";

export interface InvitePanelViewProps {
  kind: InviteKind;
  message: InviteMessage;
  /** The full link to send; empty until the page knows its own origin. */
  url: string;
  /** The browser has a share sheet that takes this invitation. */
  canShare: boolean;
  /** The primary input is a finger: the Message (text) key is shown. */
  touch: boolean;
  /** "Copied" is showing (two seconds). */
  copied: boolean;
  /** Phones: the QR code was opened. From 640px wide it is always shown. */
  qrOpen: boolean;
  onShare: () => void;
  onCopy: () => void;
  onToggleQr: () => void;
  /** A link key (WhatsApp, Message, Email, Telegram) was followed. */
  onLinkUsed: (via: Extract<InviteVia, "whatsapp" | "sms" | "email" | "telegram">) => void;
  /** People who joined through this player's invites (the DEV-571 count); null hides the line. */
  joined?: number | null;
  /** For the container to select the link when the clipboard refuses. */
  inputRef?: Ref<HTMLInputElement>;
  heading?: string;
  lede?: string;
  /** Spread onto the section (the lobby gives it an id). */
  className?: string;
}

const KEY = "min-h-[44px] flex-1 min-[420px]:flex-none";

/**
 * Invite people who are not on the platform yet (DEV-589): the share sheet first (contacts and several
 * people come from the apps in it), the link, keys into WhatsApp, text, mail and Telegram for browsers
 * without a share sheet, and a QR code for the people at the same table. Spec:
 * docs/superpowers/specs/2026-11-19-external-invites-design.md.
 */
export function InvitePanelView({
  kind,
  message,
  url,
  canShare,
  touch,
  copied,
  qrOpen,
  onShare,
  onCopy,
  onToggleQr,
  onLinkUsed,
  joined = null,
  inputRef,
  heading = "Invite friends",
  lede,
  className,
}: InvitePanelViewProps) {
  const uid = useId();
  const ready = url !== "";
  const what = kind === "room" ? "table" : kind === "league" ? "league" : "ruleset";
  return (
    <section aria-labelledby={`${uid}-title`} className={`@container ${CARD_CLASS} ${className ?? ""}`}>
      <h2 id={`${uid}-title`} className="font-ft-display text-[28px] font-normal leading-none sm:text-[32px]">
        {heading}
      </h2>
      <p className="mt-2 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/80">
        {lede ?? `Send the link. Whoever opens it signs up if they need to, then lands at your ${what}.`}
      </p>

      {canShare && (
        <PillButton size="lg" onClick={onShare} disabled={!ready} className="mt-5 min-h-[56px] w-full">
          Share invite
        </PillButton>
      )}

      <div className="mt-5">
        <label htmlFor={`${uid}-link`} className="mb-1.5 block font-ft-body text-[14px] font-bold uppercase tracking-[0.08em] text-ft-ink/60">
          Invite link
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id={`${uid}-link`}
            ref={inputRef}
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
            className={`${INPUT_CLASS} min-h-[44px] min-w-0 flex-1 basis-[12rem] !px-3 !py-2 !text-[15px]`}
          />
          <PillButton variant="secondary" size="sm" onClick={onCopy} disabled={!ready} className="min-h-[44px] w-full min-[420px]:w-auto">
            {copied ? "Copied" : "Copy link"}
          </PillButton>
          <span role="status" className="sr-only">
            {copied ? "Invite link copied" : ""}
          </span>
        </div>
      </div>

      {ready && (
        <div className="mt-5">
          <p className="mb-2 font-ft-body text-[14px] font-bold uppercase tracking-[0.08em] text-ft-ink/60">Or send it via</p>
          <div className="flex flex-wrap gap-3">
            <PillButton variant="go" size="sm" href={whatsappUrl(message, url)} external onNavigate={() => onLinkUsed("whatsapp")} className={KEY}>
              WhatsApp
            </PillButton>
            {touch && (
              <PillButton variant="secondary" size="sm" href={smsUrl(message, url)} external onNavigate={() => onLinkUsed("sms")} className={KEY}>
                Message
              </PillButton>
            )}
            <PillButton variant="secondary" size="sm" href={mailtoUrl(message, url)} external onNavigate={() => onLinkUsed("email")} className={KEY}>
              Email
            </PillButton>
            <PillButton variant="secondary" size="sm" href={telegramUrl(message, url)} external onNavigate={() => onLinkUsed("telegram")} className={KEY}>
              Telegram
            </PillButton>
          </div>
        </div>
      )}

      {ready && (
        <div className="mt-5">
          <PillButton
            variant="secondary"
            size="sm"
            onClick={onToggleQr}
            aria-expanded={qrOpen}
            aria-controls={`${uid}-qr`}
            className="min-h-[44px] w-full @[30rem]:hidden"
          >
            {qrOpen ? "Hide QR code" : "Show QR code"}
          </PillButton>
          <div id={`${uid}-qr`} className={`${qrOpen ? "block" : "hidden @[30rem]:block"} mt-4 @[30rem]:mt-0`}>
            <div className="flex flex-col items-center gap-3 @[30rem]:flex-row @[30rem]:items-center @[30rem]:gap-5">
              <QrCode
                url={url}
                label={`QR code that opens the invite to your ${what}`}
                className="h-[220px] w-[220px] flex-none"
              />
              <p className="max-w-[28ch] text-center font-ft-body text-[16px] font-medium leading-snug @[30rem]:text-left">
                Sitting at the same table? Point a phone camera at this code to open the invite.
              </p>
            </div>
          </div>
        </div>
      )}
      {joined !== null && (
        <p className="mt-5 border-t-[3px] border-ft-ink/15 pt-4 font-ft-body text-[15px] font-bold text-ft-ink/75">
          {joined === 1 ? "1 friend has joined through your invites." : `${joined} friends have joined through your invites.`}
        </p>
      )}
    </section>
  );
}
