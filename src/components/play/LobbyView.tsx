import { railNotice, type RailNoticeState } from "@/lib/rail/lobbyNotice";
import { useId } from "react";
import { playerNameOrRemoved } from "@/lib/game/removedPlayer";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { PillButton } from "@/components/ui/PillButton";
import { avatarUrl } from "@/lib/avatars";
import { TABLE_LEVEL_LABEL } from "@/lib/game/tableLevel";
import type { LobbySummary } from "@/lib/game/lobbySummary";
import { CARD_CLASS, ERROR_CLASS } from "@/components/auth/fields";
import { SeriesLetters } from "@/components/ui/SeriesLetters";
import { Stamp } from "@/components/ui/Stamp";
import { dealLabel, lettersOf, type SeriesSnapshot } from "@/lib/game/series";

export interface LobbyViewPlayer {
  profile_id: string;
  seat: number;
  display_name: string | null;
  avatar: string | null;
}

export interface LobbyViewProps {
  code: string;
  /** Seated players with the mascot already applied; any order. */
  players: LobbyViewPlayer[];
  maxPlayers: number;
  currentUserId: string;
  hostId: string;
  summary: LobbySummary;
  /** The SHIT series so far (DEV-541), or null when the room plays no series. */
  series?: SeriesSnapshot | null;
  /** League rail (watching) at this table: who can watch, or "off", or "blocked" (a non-member is seated). Null (a plain room) shows no notice. */
  rail?: RailNoticeState | null;
  isHost: boolean;
  starting: boolean;
  startError: string | null;
  /** The code was just copied (shown for two seconds). */
  copied: boolean;
  /** The device can open a share sheet; otherwise the button copies the code. */
  canShare: boolean;
  onCopy: () => void;
  onStart: () => void;
  /** The host's "Change the table" control (its own state); left out for everyone else. */
  rulesEditor?: React.ReactNode;
  /** The invite panel (DEV-589: share sheet, link, QR); shown while a seat is free. */
  invite?: React.ReactNode;
  /** The felt chat feed (it fills a fixed-height dark panel). */
  chat: React.ReactNode;
}

const CHIP_BASE = "rounded-full border-[3px] border-ft-ink px-3 py-1 font-ft-body text-[15px] font-bold leading-tight";

function Chip({ children, className = "bg-ft-face text-ft-ink" }: { children: React.ReactNode; className?: string }) {
  return <span className={`${CHIP_BASE} ${className}`}>{children}</span>;
}

/** A player's picture: a character image, or a ring with the legacy symbol or initial. */
function SeatAvatar({ avatar, name }: { avatar: string | null; name: string }) {
  const src = avatar ? avatarUrl(avatar) : null;
  if (src) return <AvatarRing src={src} alt="" size={44} />;
  return (
    <span
      aria-hidden="true"
      className="grid size-[44px] flex-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold font-ft-display text-[20px] shadow-[3px_3px_0_#1a1340]"
    >
      {avatar ? avatar.slice(0, 2) : name.charAt(0).toUpperCase()}
    </span>
  );
}

/** The felt lobby body: code, seats, settings summary, the start button and the chat. Markup only; Lobby owns state and subscriptions. */
export default function LobbyView({
  code,
  players,
  maxPlayers,
  currentUserId,
  hostId,
  summary,
  series = null,
  rail = null,
  isHost,
  starting,
  startError,
  copied,
  canShare,
  onCopy,
  onStart,
  rulesEditor,
  invite,
  chat,
}: LobbyViewProps) {
  const uid = useId();
  const seated = [...players].sort((a, b) => a.seat - b.seat);
  const openSeats = Math.max(0, maxPlayers - seated.length);
  const full = seated.length >= maxPlayers;
  const seriesOver = series?.over ?? false;
  const official = series?.officialShitheadId
    ? playerNameOrRemoved(seated.find((p) => p.profile_id === series.officialShitheadId)?.display_name)
    : null;

  return (
    <div className="@container">
      <div className="grid gap-6 @[56rem]:grid-cols-[minmax(0,1fr)_22rem] @[56rem]:items-start">
        <div className="min-w-0 space-y-6">
          {/* Room code */}
          <section className={`${CARD_CLASS} text-center`} aria-labelledby={`${uid}-lobby-code-title`}>
            <h1 id={`${uid}-lobby-code-title`} className="mb-3 font-ft-body text-[16px] font-bold uppercase tracking-[0.08em] text-ft-ink/60">
              Room code
            </h1>
            <button
              type="button"
              onClick={onCopy}
              aria-label={`Room code ${code.split("").join(" ")}. ${canShare ? "Share" : "Copy"} it.`}
              className="ft-press ft-press-lg relative block w-full min-h-[64px] cursor-pointer rounded-[20px] border-[3px] border-ft-ink bg-ft-gold px-3 py-3 font-ft-display text-[44px] leading-none tracking-[0.12em] text-ft-ink min-[420px]:text-[60px] sm:text-[72px]"
            >
              {code}
            </button>
            <div className="mt-6">
              <PillButton variant="secondary" onClick={onCopy}>
                {copied ? "Copied" : canShare ? "Share" : "Copy code"}
              </PillButton>
            </div>
            <p className="mt-3 font-ft-body text-[18px] font-medium">
              {full ? "Table is full" : "Send this to your victims"}
            </p>
            {/* Live region: only the table filling up is announced, not every refresh. */}
            <p role="status" className="sr-only">
              {full ? "Table is full" : ""}
            </p>
          </section>

          {!full && invite}

          {/* Seats */}
          <section className={CARD_CLASS} aria-labelledby={`${uid}-lobby-table-title`}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 id={`${uid}-lobby-table-title`} className="font-ft-display text-[32px] font-normal leading-none">
                The table
              </h2>
              <Chip className={full ? "bg-ft-gold text-ft-ink" : "bg-ft-face text-ft-ink"}>
                {seated.length}/{maxPlayers} seated
              </Chip>
            </div>
            <ul className="space-y-3">
              {seated.map((p) => {
                const isMe = p.profile_id === currentUserId;
                const isRoomHost = p.profile_id === hostId;
                const name = playerNameOrRemoved(p.display_name);
                return (
                  <li
                    key={p.profile_id}
                    className={`flex min-h-[60px] items-center gap-3 rounded-[16px] border-[3px] border-ft-ink px-3 py-2 ${
                      isMe ? "bg-ft-gold" : "bg-ft-face"
                    }`}
                  >
                    <SeatAvatar avatar={p.avatar} name={name} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-ft-display text-[20px] leading-tight">
                        {name}
                        {isMe && <span className="ml-2 font-ft-body text-[16px] font-bold text-ft-ink/70">(you)</span>}
                      </span>
                      <span className="block font-ft-body text-[14px] font-bold uppercase tracking-[0.06em] text-ft-ink/60">
                        Seat {p.seat}
                      </span>
                    </span>
                    {series && <SeriesLetters count={lettersOf(series, p.profile_id)} tone="card" />}
                    {isRoomHost && <Chip className="bg-ft-teal text-ft-ink">Host</Chip>}
                  </li>
                );
              })}
              {Array.from({ length: openSeats }, (_, i) => (
                <li
                  key={`open-${i}`}
                  className="flex min-h-[60px] items-center rounded-[16px] border-[3px] border-dashed border-ft-ink/40 px-4 font-ft-body text-[16px] font-bold text-ft-ink/50"
                >
                  Seat open
                </li>
              ))}
            </ul>
          </section>

          {/* Settings summary */}
          <section className={CARD_CLASS} aria-labelledby={`${uid}-lobby-rules-title`}>
            <h2 id={`${uid}-lobby-rules-title`} className="mb-4 font-ft-display text-[32px] font-normal leading-none">
              Table rules
            </h2>
            <ul className="flex flex-wrap gap-2">
              <li>
                <Chip className={summary.level === "expert" ? "bg-ft-red text-white" : "bg-ft-teal text-ft-ink"}>
                  {TABLE_LEVEL_LABEL[summary.level]}
                </Chip>
              </li>
              <li>
                <Chip>{summary.rulesetLabel}</Chip>
              </li>
              {series && (
                <li>
                  <Chip className="bg-ft-red text-white">SHIT series</Chip>
                </li>
              )}
              <li>
                <Chip>{summary.turnLabel}</Chip>
              </li>
              {summary.houseRules.map((title) => (
                <li key={title}>
                  <Chip className="bg-ft-pink text-ft-ink">{title}</Chip>
                </li>
              ))}
            </ul>
            {rail && (
              <p data-rail-notice className="mt-4 font-ft-body text-[15px] font-bold leading-snug text-ft-ink/80">
                {railNotice(rail)}
              </p>
            )}
            {rulesEditor && <div className="mt-5">{rulesEditor}</div>}
          </section>

          {/* Host action / waiting */}
          {isHost ? (
            <section className={CARD_CLASS} aria-label="Start the game">
              {seriesOver && (
                <div className="mb-4 flex flex-col items-center gap-2 text-center">
                  <Stamp tone="cream" className="bg-ft-red! text-white!">Series over</Stamp>
                  <p className="m-0 font-ft-display text-[22px] leading-tight">
                    {official ?? "Somebody"} spelled SHIT: the official shithead.
                  </p>
                  <p className="m-0 font-ft-body text-[16px] font-medium">Deal starts a new series, letters back to zero.</p>
                </div>
              )}
              {seated.length < 2 && (
                <p className="mb-4 text-center font-ft-body text-[18px] font-bold">
                  You need a victim. Share the code above.
                </p>
              )}
              {startError && (
                <div role="alert" className={ERROR_CLASS}>
                  {startError}
                </div>
              )}
              <PillButton size="lg" className="w-full" disabled={starting || seated.length < 2} onClick={onStart}>
                {starting ? "Dealing..." : dealLabel(seriesOver)}
              </PillButton>
            </section>
          ) : (
            <section className={`${CARD_CLASS} text-center`} aria-label="Waiting for the host">
              <p role="status" className="flex items-center justify-center gap-3 font-ft-display text-[22px] leading-tight">
                <span aria-hidden="true" className="size-4 flex-none rounded-full border-[3px] border-ft-ink bg-ft-gold motion-safe:animate-pulse" />
                {seriesOver ? "Waiting for the host to start a new series..." : "Waiting for the host to deal..."}
              </p>
              <p className="mt-2 font-ft-body text-[17px] font-medium">
                The host will start the game when everyone is seated.
              </p>
            </section>
          )}
        </div>

        {/* Table chat */}
        <section
          aria-labelledby={`${uid}-lobby-chat-title`}
          className="flex h-[420px] min-w-0 flex-col overflow-hidden rounded-[24px] border-[3px] border-ft-ink bg-ft-panel pb-3 text-ft-text shadow-[5px_6px_0_#0d0624] @[56rem]:sticky @[56rem]:top-4 @[56rem]:h-[520px]"
        >
          <h2 id={`${uid}-lobby-chat-title`} className="flex-none px-4 pb-1 pt-4 font-ft-display text-[24px] font-normal leading-none">
            Table chat
          </h2>
          {chat}
        </section>
      </div>
    </div>
  );
}
