"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/play/Avatar";
import { BadgeImage } from "@/components/account/BadgeImage";
import { ringClassForAvatar } from "@/lib/avatarRing";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { REMOVED_PLAYER_AVATAR, REMOVED_PLAYER_NAME, isRemovedPlayer } from "@/lib/game/removedPlayer";
import { gamesPlayedLabel, memberSinceLabel, type LoadPlayerCard, type PlayerCardLookup } from "@/lib/game/playerCardClient";
import { FollowKey } from "@/components/friends/FollowKey";
import { PlayerSafety } from "@/components/moderation/PlayerSafety";
import { followRequest, unfollowRequest } from "@/lib/follows/client";
import { followNotice } from "@/lib/follows/notice";
import { Sheet } from "./Sheet";

/** The popup's follow state (DEV-580): the key, and a fixed-copy notice when a try failed. */
export interface PopupFollow {
  following: boolean;
  busy: boolean;
  notice: string | null;
  onToggle: () => void;
}

/** What the card is showing: a lookup under way, or its result. */
export type ProfileState = { kind: "loading" } | PlayerCardLookup;

/**
 * The inside of the profile popup (DEV-578), without the dialog around it so the style guide can
 * show every state. `name` and `avatar` are what the table already knows (shown while loading and
 * on an error); a loaded card replaces them with the server's. A removed player is "Removed player"
 * with the default picture.
 */
export function PlayerProfileBody({
  name,
  avatar,
  state,
  onRetry,
  follow,
  profileHref,
  safety,
}: {
  name: string;
  avatar: string | null | undefined;
  state: ProfileState;
  onRetry?: () => void;
  /** The Follow key (another player's loaded card only); left out for yourself and for practice. */
  follow?: PopupFollow;
  /** The link to the full profile page (opens in a new tab so the game stays on screen). */
  profileHref?: string;
  /** Report and Block for another player's loaded card (DEV-592); left out for yourself and for practice. */
  safety?: React.ReactNode;
}) {
  const gone = state.kind === "gone";
  const shownAvatar = gone ? REMOVED_PLAYER_AVATAR : state.kind === "ok" ? state.card.avatar : avatar;
  const since = state.kind === "ok" ? memberSinceLabel(state.card.memberSince) : "";
  return (
    <div className="flex flex-col items-center gap-3 px-5 pb-3 pt-1 text-center" data-profile-state={state.kind}>
      <span
        aria-hidden
        className={`grid size-[88px] flex-none place-items-center overflow-hidden rounded-full border-[3px] border-ft-ink bg-ft-hero text-[44px] leading-none shadow-[3px_4px_0_#1a1340] ${ringClassForAvatar(shownAvatar)}`}
      >
        <Avatar value={shownAvatar} size={88} className="grid h-full! w-full! place-items-center" />
      </span>
      {/* The dialog's title says the name too; this big one is for the eye. */}
      <p aria-hidden className="font-ft-display text-[24px] leading-tight">{gone ? REMOVED_PLAYER_NAME : state.kind === "ok" ? state.card.name : name}</p>

      {state.kind === "loading" && (
        <p role="status" className="font-ft-body text-[15px] font-bold text-ft-text/70">
          Loading profile…
        </p>
      )}

      {state.kind === "error" && (
        <div role="alert" className="flex flex-col items-center gap-2">
          <p className="font-ft-body text-[15px] font-bold">Could not load this profile.</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="ft-press ft-press-sm relative min-h-11 cursor-pointer rounded-full border-[3px] border-ft-ink bg-ft-gold px-5 font-ft-display text-[16px] text-ft-ink"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {gone && <p className="font-ft-body text-[15px] font-medium text-ft-text/70">This player has no profile any more.</p>}

      {state.kind === "ok" && (
        <>
          {follow && (
            <div className="flex w-full flex-col items-center gap-2">
              <FollowKey following={follow.following} busy={follow.busy} onToggle={follow.onToggle} name={state.card.name} className="w-full" />
              {follow.notice && (
                <p role="alert" className="font-ft-body text-[14px] font-bold">
                  {follow.notice}
                </p>
              )}
            </div>
          )}
          {safety}
          <dl className="grid w-full grid-cols-2 gap-2.5 text-left">
            <div className="rounded-[14px] border-[3px] border-ft-ink bg-ft-cream px-3 py-2 text-ft-ink">
              <dt className="font-ft-body text-[12px] font-bold leading-tight text-ft-ink/65">Member since</dt>
              <dd className="font-ft-display text-[18px] leading-tight">{since || "Unknown"}</dd>
            </div>
            <div className="rounded-[14px] border-[3px] border-ft-ink bg-ft-cream px-3 py-2 text-ft-ink">
              <dt className="font-ft-body text-[12px] font-bold leading-tight text-ft-ink/65">Games</dt>
              <dd className="font-ft-display text-[18px] leading-tight">{gamesPlayedLabel(state.card.gamesPlayed)}</dd>
            </div>
          </dl>
          <div className="w-full text-left">
            <h3 className="mb-1.5 font-ft-display text-[16px] font-normal leading-tight">Latest achievements</h3>
            {state.card.achievements.length === 0 ? (
              <p className="font-ft-body text-[15px] font-medium text-ft-text/70">No achievements yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {state.card.achievements.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-[14px] border-[3px] border-ft-ink bg-ft-gold px-3 py-1.5 text-ft-ink shadow-[3px_3px_0_#1a1340]"
                  >
                    <BadgeImage id={a.id} size={32} />
                    <span className="min-w-0 flex-1 font-ft-display text-[17px] leading-tight">{a.title}</span>
                    {a.earnedAt && (
                      <span className="flex-none font-ft-body text-[12px] font-bold leading-tight text-ft-ink/70">
                        {memberSinceLabel(a.earnedAt)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {profileHref && (
            <a
              href={profileHref}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center font-ft-body text-[16px] font-bold text-ft-text underline underline-offset-4 hover:text-ft-gold"
            >
              View profile
            </a>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Tapping a player at the table (DEV-578): a dialog with their member-since date, games played and
 * three latest achievements, loaded when it opens. The table's own name and picture show at once; a
 * removed player (no name in the table's list) is shown without any request. Remount per player
 * (`key`), so a lookup never lands on another player's card.
 */
export function PlayerProfilePopup({
  playerId,
  player,
  load,
  desktop,
  landscape = false,
  onClose,
}: {
  playerId: string;
  player: PlayerInfo | undefined;
  load: LoadPlayerCard;
  desktop: boolean;
  /** Landscape phone: a tall centred card instead of a bottom sheet. */
  landscape?: boolean;
  onClose: () => void;
}) {
  const removed = isRemovedPlayer(player);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; lookup: PlayerCardLookup } | null>(null);
  const [followOverride, setFollowOverride] = useState<boolean | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [followMsg, setFollowMsg] = useState<string | null>(null);

  useEffect(() => {
    if (removed) return;
    const controller = new AbortController();
    load(playerId, controller.signal).then((lookup) => {
      if (!controller.signal.aborted) setResult({ attempt, lookup });
    });
    return () => controller.abort();
  }, [removed, load, playerId, attempt]);

  const state: ProfileState = removed
    ? { kind: "gone" }
    : result && result.attempt === attempt
      ? result.lookup
      : { kind: "loading" };
  const card = state.kind === "ok" ? state.card : null;
  const canFollow = card !== null && card.self === false;
  const following = followOverride ?? card?.iFollow ?? false;
  const toggleFollow = async () => {
    if (followBusy) return;
    const next = !following;
    setFollowBusy(true);
    setFollowMsg(null);
    setFollowOverride(next);
    const outcome = await (next ? followRequest(playerId) : unfollowRequest(playerId));
    if (outcome !== "ok") {
      setFollowOverride(!next);
      setFollowMsg(followNotice(outcome));
    }
    setFollowBusy(false);
  };
  const name = removed ? REMOVED_PLAYER_NAME : (player?.display_name?.trim() ?? REMOVED_PLAYER_NAME);

  return (
    <Sheet
      title={state.kind === "ok" ? state.card.name : name}
      contentKey={playerId}
      desktop={desktop}
      landscape={landscape}
      onClose={onClose}
    >
      <PlayerProfileBody
        name={name}
        avatar={player?.avatar}
        state={state}
        onRetry={() => setAttempt((a) => a + 1)}
        follow={canFollow ? { following, busy: followBusy, notice: followMsg, onToggle: toggleFollow } : undefined}
        profileHref={canFollow ? `/players/${playerId}` : undefined}
        safety={canFollow ? <PlayerSafety playerId={playerId} name={state.kind === "ok" ? state.card.name : name} /> : undefined}
      />
    </Sheet>
  );
}
