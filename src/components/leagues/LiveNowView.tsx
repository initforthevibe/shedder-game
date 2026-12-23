import { useId } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { playerNameOrRemoved } from "@/lib/game/removedPlayer";
import type { LiveGame } from "@/lib/rail/liveNow";
import { watchHref, watchableGames, watchingLabel } from "@/lib/rail/liveStrip";
import { CARD_CLASS, Chip, PlayerAvatar, SectionHeading } from "./parts";

/**
 * "Live now" on a league page (spec 2.6): one card per game a member may watch, with the players'
 * pictures and names, the ruleset chip, "N watching" and one gold Watch key. Markup only; the
 * container polls. A game the viewer is playing in is left out (they sit at it), and with nothing
 * to show the whole section is absent: no empty card, no error for anyone.
 */
export function LiveNowView({
  leagueId,
  games,
  viewerId,
}: {
  leagueId: string;
  games: readonly LiveGame[];
  viewerId: string;
}) {
  const uid = useId();
  const shown = watchableGames(games, viewerId);
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby={`${uid}-live-heading`}>
      <div className="mb-5 flex items-center gap-3">
        <SectionHeading id={`${uid}-live-heading`}>Live now</SectionHeading>
        <Chip tone="gold">{shown.length}</Chip>
      </div>
      <ul className="grid list-none gap-3 p-0 sm:grid-cols-2">
        {shown.map((game) => {
          const watching = watchingLabel(game.watchers);
          const names = game.players.map((p) => playerNameOrRemoved(p.name)).join(", ");
          return (
            <li key={game.gameId} className={`${CARD_CLASS} flex flex-col gap-4 !p-4 sm:!p-5`}>
              <div className="flex items-center gap-2.5">
                <ul aria-hidden className="m-0 flex list-none items-center p-0">
                  {game.players.map((p, i) => (
                    <li key={p.profileId} className={i === 0 ? "" : "-ml-2.5"}>
                      <PlayerAvatar value={p.avatar} size={40} />
                    </li>
                  ))}
                </ul>
                <p className="min-w-0 flex-1 break-words font-ft-body text-[16px] font-bold leading-snug">
                  <span className="sr-only">Playing: </span>
                  {names}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip tone="gold">{game.ruleset.label}</Chip>
                {game.ruleset.level === "expert" && <Chip tone="teal">Expert</Chip>}
                {watching && <Chip>{watching}</Chip>}
              </div>
              <PillButton href={watchHref(leagueId, game.gameId)} className="w-full">
                Watch<span className="sr-only">{` the table of ${names}`}</span>
              </PillButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
