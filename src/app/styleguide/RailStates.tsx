"use client";

import { RailBanner } from "@/components/rail/RailBanner";
import { RailGameOverView } from "@/components/rail/RailGameOverView";
import { RailStateView, type RailStateKind } from "@/components/rail/RailStateView";
import { ChatRailTabs, RailChatHint } from "@/components/rail/RailChatSheet";
import { RailReactionStrip } from "@/components/rail/RailReactionStrip";
import { WatchersChip } from "@/components/rail/WatchersChip";
import { LiveNowView } from "@/components/leagues/LiveNowView";
import type { LiveGame } from "@/lib/rail/liveNow";
import { emoteUrl } from "@/lib/chat/emotes";
import { useState } from "react";
import type { ChatRailTab } from "@/components/rail/RailChatSheet";
import { FeltChatView } from "@/components/table/chat/FeltChatFeed";
import { mergeFeed } from "@/components/table/chat/feedItems";
import { RAIL_CHAT_NOTICE } from "@/lib/game/railErrors";
import type { RailChatMessage } from "@/lib/chat/railChat";

const NOW = 1_000_000;
const CHAT: RailChatMessage[] = [
  { id: "m1", senderId: "p1", name: "Mara", avatar: "frog", kind: "text", text: "Nice play, Kit", side: "rail", at: NOW },
  { id: "m2", senderId: "g1", name: "Sam", avatar: "sailor", kind: "text", text: "First time watching, how does a joker work?", side: "rail", badge: "Guest", at: NOW + 1 },
  { id: "m3", senderId: "p2", name: "Kit", avatar: "punk", kind: "text", text: "It makes the next player eat the pile", side: "table", badge: "Player", at: NOW + 2 },
  { id: "m4", senderId: "p0", name: "Pascal", avatar: "gorilla", kind: "text", text: "Joining the league now", side: "rail", at: NOW + 3 },
];

/** The rail chat for a guest: the Guest badge beside a guest's name, and a refused send's fixed note. */
function GuestChat({ note = null }: { note?: string | null }) {
  const [text, setText] = useState("");
  return (
    <div className="flex h-[420px] flex-col bg-ft-panel text-ft-text">
      <RailChatHint audience="rail" guest />
      <FeltChatView
        items={mergeFeed(CHAT, [])}
        meId="p0"
        showEmotes={false}
        emotePanel={null}
        onToggleEmotes={() => {}}
        text={text}
        onText={setText}
        onSend={() => {}}
        inputId={note ? "guest-chat-note" : "guest-chat"}
        note={note}
      />
    </div>
  );
}

/**
 * The rail's screens with sample props (DEV-600): the strip that stands where the action bar is, the
 * game-over standings, and every full-screen state. The whole table is at /styleguide/rail.
 */
const PLAYERS = [
  { profile_id: "p0", display_name: "Pascal", avatar: "gorilla" },
  { profile_id: "p1", display_name: "Mara", avatar: "frog" },
  { profile_id: "p2", display_name: "Kit", avatar: "punk" },
  { profile_id: "p3", display_name: "Joris Longname I", avatar: "shithead" },
];
const ORDER = ["p0", "p1", "p2", "p3"];
const STATES: { kind: RailStateKind; caption: string }[] = [
  { kind: "loading", caption: "Loading skeleton" },
  { kind: "notAllowed", caption: "Not allowed or missing (one screen for all of them, also a guest whose league stopped being public)" },
  { kind: "full", caption: "Game's rail full (409 rail_full)" },
  { kind: "busy", caption: "Already watching two games (409 rail_busy)" },
  { kind: "rateLimited", caption: "Rate limited (429)" },
  { kind: "signedOut", caption: "Signed out (401)" },
  { kind: "error", caption: "Fixed-copy error" },
  { kind: "ended", caption: "Game ended before you arrived" },
];

const LIVE_GAMES: LiveGame[] = [
  {
    gameId: "g1",
    startedAt: "2026-11-20T20:00:00Z",
    players: [
      { profileId: "p1", name: "Mara", avatar: "frog" },
      { profileId: "p2", name: "Kit", avatar: "punk" },
      { profileId: "p3", name: "Joris Longname the First of Amsterdam", avatar: "granny" },
    ],
    ruleset: { label: "Advanced rules", level: "expert" },
    watchers: 3,
  },
  {
    gameId: "g2",
    startedAt: "2026-11-20T20:05:00Z",
    players: [
      { profileId: "p4", name: "Sam", avatar: "sailor" },
      { profileId: "p5", name: "Lee", avatar: "tweaker" },
    ],
    ruleset: { label: "Standard rules", level: "beginner" },
    watchers: 0,
  },
  {
    gameId: "g3",
    startedAt: "2026-11-20T20:10:00Z",
    players: [
      { profileId: "p6", name: "Ana", avatar: "dove" },
      { profileId: "p0", name: "Pascal", avatar: "gorilla" },
    ],
    ruleset: { label: "Standard rules", level: "beginner" },
    watchers: 1,
  },
];

const REACTIONS = [
  { id: "r1", senderId: "p1", avatar: "frog", url: emoteUrl("laughing", 0), at: 0 },
  { id: "r2", senderId: "p2", avatar: "punk", url: emoteUrl("laughing", 0), at: 0 },
  { id: "r3", senderId: "p3", avatar: "granny", url: emoteUrl("laughing", 0), at: 0 },
];

function TabsDemo({ unread = false }: { unread?: boolean }) {
  const [tab, setTab] = useState<ChatRailTab>("rail");
  return (
    <div className="flex h-[200px] flex-col rounded-[20px] bg-ft-panel py-2 text-ft-text">
      <ChatRailTabs
        tab={tab}
        onTab={setTab}
        railUnread={unread}
        chat={<p className="px-4 py-2 font-ft-body text-[15px]">Table chat feed</p>}
        rail={
          <>
            <RailChatHint audience="table" />
            <p className="px-4 py-2 font-ft-body text-[15px]">Rail chat feed</p>
          </>
        }
      />
    </div>
  );
}

function Frame({ caption, children, tall = false }: { caption: string; children: React.ReactNode; tall?: boolean }) {
  return (
    <figure className="flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
      <figcaption className="max-w-[320px]">{caption}</figcaption>
      <div className={`relative ${tall ? "h-[568px]" : ""} w-[320px] overflow-hidden rounded-[28px] border-[3px] border-ft-ink bg-ft-felt shadow-[0_6px_0_#0d0624] [transform:translateZ(0)]`}>
        {children}
      </div>
    </figure>
  );
}

export function RailStates() {
  return (
    <div className="flex flex-col gap-8">
      <p className="font-ft-body text-[15px] text-ft-text/80">
        <a className="font-bold text-ft-gold underline" href="/styleguide/rail">Open the whole rail table</a> (also
        ?state=reconnecting, next, finished): resize to 375px, a landscape phone or 1280px.
      </p>
      <div className="flex flex-wrap items-start gap-8">
        <Frame caption="The strip on the table: default, with watchers, reconnecting, next game">
          <div className="flex flex-col gap-2 py-3">
            <RailBanner leaveHref="#" />
            <RailBanner leaveHref="#" watchers={4} />
            <RailBanner leaveHref="#" reconnecting />
            <RailBanner leaveHref="#" nextGameHref="#" />
          </div>
        </Frame>
        <Frame caption="A guest's strip (signed-in non-member on a public league): Join key, with watchers, reconnecting, request to join, and next game (Join steps aside)">
          <div className="flex flex-col gap-2 py-3">
            <RailBanner leaveHref="#" guestJoin={{ href: "#", kind: "join" }} />
            <RailBanner leaveHref="#" watchers={12} guestJoin={{ href: "#", kind: "join" }} />
            <RailBanner leaveHref="#" reconnecting guestJoin={{ href: "#", kind: "join" }} />
            <RailBanner leaveHref="#" guestJoin={{ href: "#", kind: "request" }} />
            <RailBanner leaveHref="#" nextGameHref="#" guestJoin={{ href: "#", kind: "join" }} />
          </div>
        </Frame>
        <Frame caption="Rail chat for a guest: hint, Guest and Player badges, no note">
          <GuestChat />
        </Frame>
        <Frame caption="Chat refused: rate limit (429)">
          <GuestChat note={RAIL_CHAT_NOTICE.rateLimited} />
        </Frame>
        <Frame caption="Chat refused: the gate (403 or 404, account under a day old)">
          <GuestChat note={RAIL_CHAT_NOTICE.gated} />
        </Frame>
        <Frame caption="Standings when the game ends (with a next game: Watch is gold, Back to league is secondary)" tall>
          <RailGameOverView finishedOrder={ORDER} players={PLAYERS} leagueHref="#" nextGameHref="#" inline />
        </Frame>
        <Frame caption="Standings, no next game yet" tall>
          <RailGameOverView finishedOrder={ORDER} players={PLAYERS} leagueHref="#" inline />
        </Frame>
      </div>
      <div className="flex flex-wrap items-start gap-8">
        <Frame caption="Live now on a league page: a long name, an expert chip, no watchers (hidden), and your own game left out (the third card is not drawn)">
          <div className="px-3 py-4">
            <LiveNowView leagueId="l1" games={LIVE_GAMES} viewerId="p0" />
          </div>
        </Frame>
        <Frame caption="Live now with one game">
          <div className="px-3 py-4">
            <LiveNowView leagueId="l1" games={LIVE_GAMES.slice(1, 2)} viewerId="p0" />
          </div>
        </Frame>
        <Frame caption="Live now with only your own game, or nothing: the section is absent (empty frame)">
          <div className="min-h-[40px] px-3 py-4">
            <LiveNowView leagueId="l1" games={LIVE_GAMES.slice(2)} viewerId="p0" />
            <LiveNowView leagueId="l1" games={[]} viewerId="p0" />
          </div>
        </Frame>
        <Frame caption="Chat sheet for a player with the Rail tab on (Rail selected, hint), then with an unread dot">
          <div className="flex flex-col gap-3 p-3">
            <TabsDemo />
            <TabsDemo unread />
          </div>
        </Frame>
        <Frame caption="Spectator hint above the rail chat">
          <div className="bg-ft-panel text-ft-text">
            <RailChatHint audience="rail" />
          </div>
        </Frame>
        <Frame caption="Reaction strip (last three, 3 s each) and the N watching chip (1 and 12; hidden at 0)">
          <div className="flex flex-col items-start gap-3 p-4">
            <RailReactionStrip reactions={REACTIONS} />
            <WatchersChip count={1} />
            <WatchersChip count={12} />
            <WatchersChip count={0} />
          </div>
        </Frame>
      </div>
      <div className="flex flex-wrap items-start gap-8">
        {STATES.map((s) => (
          <Frame key={s.kind} caption={s.caption}>
            <RailStateView kind={s.kind} leagueHref="#" signInHref="#" onRetry={() => {}} inline />
          </Frame>
        ))}
      </div>
    </div>
  );
}
