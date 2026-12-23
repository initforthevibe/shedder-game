"use client";

import { useId, useState } from "react";
import CreateOrJoinView from "@/components/play/CreateOrJoinView";
import LobbyView, { type LobbyViewPlayer } from "@/components/play/LobbyView";
import GameConfigControls, { type GameConfigState } from "@/components/play/GameConfigControls";
import { DEFAULT_GAME_CONFIG, presetRuleset, type SavedRuleset } from "@/lib/game/customRuleset";
import type { SavedRulesetsControl } from "@/lib/game/useSavedRulesets";
import { SavedRulesetsManager } from "@/components/account/SavedRulesetsManager";
import { MarketplaceSectionView } from "@/components/play/MarketplaceSection";
import { RulesetMarketView } from "@/components/rulesets/RulesetMarketView";
import type { PublishedRuleset } from "@/lib/game/marketplace";
import { InvitePanelView } from "@/components/invites/InvitePanelView";
import { RULESET_SHARE_HEADING, RULESET_SHARE_LEDE } from "@/components/rulesets/rulesetShareCopy";
import { buildInviteMessage, rulesetShareUrl } from "@/lib/invites/share";
import { HOUSE_PRISON_KEYS, type RulesetHouse } from "@/lib/game/rulesetHouse";
import { RoomNotFound } from "@/components/play/RoomNotFound";
import { RoomInvite } from "@/components/play/RoomInvite";
import PracticeSetup from "@/components/practice/PracticeSetup";
import { FeltChatView } from "@/components/table/chat/FeltChatFeed";
import { mergeFeed } from "@/components/table/chat/feedItems";
import { lobbySummary } from "@/lib/game/lobbySummary";
import { buildRoomConfig, MAX_PLAYERS } from "@/lib/game/config";
import { withTableLevel } from "@/lib/game/tableLevel";
import type { ChatMessage } from "@/lib/chat/useRoomChat";
import { CARD_CLASS } from "@/components/auth/fields";
import { SeriesSwitch } from "@/components/play/SeriesSwitch";
import { RailSwitch } from "@/components/play/RailSwitch";
import type { RailNoticeState } from "@/lib/rail/lobbyNotice";
import { SeriesLetters } from "@/components/ui/SeriesLetters";
import type { SeriesSnapshot } from "@/lib/game/series";

const NOOP = () => {};

/** A phone-width frame (360px, like the narrow phones the screens must fit) or a wide one for the desktop layout. */
function Frame({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex max-w-full flex-col gap-1 font-ft-body text-[14px] text-ft-text">
      <span>{label}</span>
      <div className="max-w-full overflow-x-auto">
        <div
          // The AuthCard screens are full-page: let them size to their content inside a frame.
          className={`${wide ? "w-[1000px]" : "w-[360px]"} rounded-[28px] border-[3px] border-ft-ink bg-ft-felt p-4 [&_main]:min-h-0! [&_main]:px-0! [&_main]:pb-2! [&_main]:pt-2!`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const SAMPLE: LobbyViewPlayer[] = [
  { profile_id: "me", seat: 1, display_name: "Pascal", avatar: "gorilla" },
  { profile_id: "u2", seat: 2, display_name: "Mara", avatar: "frog" },
  { profile_id: "u3", seat: 3, display_name: "Jonas with a very long name", avatar: "disco" },
  { profile_id: "u4", seat: 4, display_name: "Shithead", avatar: "shithead" },
];

const msg = (id: string, senderId: string, name: string, avatar: string, text: string, at: number): ChatMessage => ({
  id, senderId, name, avatar, kind: "text", text, at,
});
const CHAT: ChatMessage[] = [
  msg("1", "u2", "Mara", "frog", "who is dealing", 1),
  msg("2", "me", "Pascal", "gorilla", "me, give me a second", 2),
  { id: "3", senderId: "u3", name: "Jonas", avatar: "disco", kind: "emote", emote: "crying", variant: 0, at: 3 },
  msg("4", "u2", "Mara", "frog", "a very long message to check that the bubble wraps on a narrow phone screen", 4),
];

function ChatDemo({ messages }: { messages: ChatMessage[] }) {
  const [draft, setDraft] = useState("");
  const id = useId();
  return (
    <FeltChatView
      items={mergeFeed(messages, [])}
      meId="me"
      mascotHolderId="u4"
      showEmotes={false}
      emotePanel={null}
      onToggleEmotes={NOOP}
      text={draft}
      onText={setDraft}
      onSend={() => setDraft("")}
      inputId={id}
    />
  );
}

function Lobby({
  players,
  isHost = true,
  messages = [],
  expert,
  houseRules,
  copied,
  startError,
  starting,
  canShare,
  series,
  rail,
}: {
  series?: SeriesSnapshot | null;
  rail?: RailNoticeState | null;
  players: number;
  isHost?: boolean;
  messages?: ChatMessage[];
  expert?: boolean;
  houseRules?: boolean;
  copied?: boolean;
  startError?: string | null;
  starting?: boolean;
  canShare?: boolean;
}) {
  const ruleset = buildRoomConfig({
    preset: expert ? "sa" : "basic",
    turnSeconds: expert ? 30 : 60,
    prison: expert
      ? withTableLevel(houseRules ? { slap: true, losersTax: true } : {}, "expert")
      : houseRules
        ? { reverseOnDoubles: true }
        : {},
  });
  return (
    <LobbyView
      code="K7QXBD"
      players={SAMPLE.slice(0, players)}
      maxPlayers={MAX_PLAYERS}
      currentUserId={isHost ? "me" : "u2"}
      hostId="me"
      summary={lobbySummary(ruleset)}
      series={series}
      rail={rail}
      isHost={isHost}
      starting={!!starting}
      startError={startError ?? null}
      copied={!!copied}
      canShare={!!canShare}
      onCopy={NOOP}
      onStart={NOOP}
      chat={<ChatDemo messages={messages} />}
    />
  );
}

function CreateDemo({
  initial,
  open,
  createError,
  joinError,
  code = "",
  creating,
  joining,
}: {
  initial?: Partial<GameConfigState>;
  open?: boolean;
  createError?: string;
  joinError?: string;
  code?: string;
  creating?: boolean;
  joining?: boolean;
}) {
  const [config, setConfig] = useState<GameConfigState>({ ...DEFAULT_GAME_CONFIG, turnSeconds: 60, ...initial });
  const [c, setCode] = useState(code);
  return (
    <CreateOrJoinView
      config={config}
      onConfigChange={setConfig}
      creating={!!creating}
      createError={createError ?? null}
      onCreate={(e) => e.preventDefault()}
      code={c}
      onCodeChange={setCode}
      joining={!!joining}
      joinError={joinError ?? null}
      onJoin={(e) => e.preventDefault()}
      defaultHouseRulesOpen={open}
    />
  );
}

/** A ruleset package: Table lock on, Expert. The second sample ruleset is an older one with no house. */
const SAMPLE_HOUSE: RulesetHouse = {
  level: "expert",
  prison: Object.fromEntries(HOUSE_PRISON_KEYS.map((k) => [k, k === "tableLock"])) as RulesetHouse["prison"],
};

const SAMPLE_SAVED: SavedRuleset[] = [
  { id: "s1", name: "Friday chaos", preferred: true, ruleset: { ...presetRuleset("advanced"), powers: { reset: "2", mirror: "3", under: "7", burn: "10", skip: "8" }, jokers: 6, house: SAMPLE_HOUSE } },
  { id: "s2", name: "No mercy", ruleset: { ...presetRuleset("standard"), powers: { reset: "3", burn: "J" } } },
];

/** A saved-rulesets stand-in for the style guide: saving adds to the sample list, no network. */
function useSampleSavedRulesets(): SavedRulesetsControl {
  const [list, setList] = useState(SAMPLE_SAVED);
  return {
    list,
    status: "ready",
    save: async (name, ruleset) => {
      const saved = { id: `s${list.length + 1}`, name: name.trim(), ruleset };
      setList((l) => [...l, saved]);
      return { ok: true, saved };
    },
  };
}

const SAMPLE_PUBLISHED: PublishedRuleset[] = [
  { id: "p1", name: "Friday chaos", ruleset: SAMPLE_SAVED[0].ruleset, author: "Marnie", votes: 12, voted: true, mine: false, official: false, featured: true, createdAt: "2026-11-10T10:00:00Z" },
  { id: "p2", name: "No mercy", ruleset: SAMPLE_SAVED[1].ruleset, author: "Pascal", votes: 3, voted: false, mine: true, official: false, featured: false, createdAt: "2026-11-12T10:00:00Z" },
  { id: "p3", name: "Old school with a very long ruleset name", ruleset: presetRuleset("standard"), author: null, votes: 1, voted: false, mine: false, official: false, featured: false, createdAt: "2026-11-14T10:00:00Z" },
];
const NO_IDS: ReadonlySet<string> = new Set();
/** A sample Share panel for a card (nothing is sent). */
const SAMPLE_SHARE = (r: PublishedRuleset) => (
  <InvitePanelView
    kind="ruleset"
    message={buildInviteMessage({ kind: "ruleset", rulesetName: r.name })}
    url={rulesetShareUrl("https://www.shithead.eu", r.id, "k7qxbd2m9c")}
    canShare={false}
    touch={false}
    copied={false}
    qrOpen={false}
    onShare={() => {}}
    onCopy={() => {}}
    onToggleQr={() => {}}
    onLinkUsed={() => {}}
    heading={RULESET_SHARE_HEADING}
    lede={RULESET_SHARE_LEDE}
  />
);
const noop = () => {};

function ControlsDemo({ initial, open, withSaved }: { initial?: Partial<GameConfigState>; open?: boolean; withSaved?: boolean }) {
  const [config, setConfig] = useState<GameConfigState>({ ...DEFAULT_GAME_CONFIG, ruleset: "custom", custom: presetRuleset("advanced"), stealing: true, turnSeconds: 30, ...initial });
  const saved = useSampleSavedRulesets();
  return (
    <div className={CARD_CLASS}>
      <GameConfigControls value={config} onChange={setConfig} defaultHouseRulesOpen={open} savedRulesets={withSaved ? saved : undefined} />
    </div>
  );
}

/** Frames for the felt /play, lobby, room-not-found and practice-setup screens, with sample props. */
export function LobbyPlayStates() {
  return (
    <div className="flex flex-col gap-10">
      <div>
        <h3 className="mb-3 font-ft-display text-[22px]">Rules controls: Beginner / Expert</h3>
        <div className="flex flex-wrap items-start gap-6">
          <Frame label="Beginner selected (default), house rules closed">
            <ControlsDemo />
          </Frame>
          <Frame label="Expert selected, house rules open (No safety net is not in the list)">
            <ControlsDemo open initial={{ prison: withTableLevel({ slap: true, losersTax: true }, "expert") }} />
          </Frame>
          <Frame label="Custom ruleset: mirror on the 3, no reverse, 4 jokers">
            <ControlsDemo
              initial={{
                ruleset: "custom",
                custom: { ...presetRuleset("advanced"), powers: { reset: "2", mirror: "3", under: "7", burn: "10", skip: "8", nominate: "A" }, jokers: 4 },
              }}
            />
          </Frame>
          <Frame label="Custom with saved rulesets (/play): edit on the spot, or save the table">
            <ControlsDemo withSaved initial={{ ruleset: "custom", custom: presetRuleset("standard") }} />
          </Frame>
          <Frame label="Saved (DEV-1164): pick one of your saved rulesets; it plays under its name">
            <ControlsDemo
              withSaved
              initial={{ ruleset: "saved", custom: SAMPLE_SAVED[0].ruleset, saved: { id: "s1", name: "Friday chaos" } }}
            />
          </Frame>
          {(
            [
              ["collapsed (default)", false, "idle", []],
              ["loading", true, "loading", []],
              ["ready with 3 rows", true, "ready", SAMPLE_PUBLISHED],
              ["empty", true, "ready", []],
              ["error", true, "error", []],
            ] as const
          ).map(([label, open, status, list]) => (
            <Frame key={label} label={`Custom setup, From the marketplace: ${label}`}>
              <div className={CARD_CLASS}>
                <MarketplaceSectionView open={open} onToggle={noop} status={status} list={[...list]} onRetry={noop} onUse={noop} />
              </div>
            </Frame>
          ))}
          <Frame label="Account page: your rulesets">
            <div className={CARD_CLASS}>
              <SavedRulesetsManager initial={SAMPLE_SAVED} />
            </div>
          </Frame>
          <Frame label="Account page: with Publish keys and Published by you">
            <div className={CARD_CLASS}>
              <SavedRulesetsManager
                initial={SAMPLE_SAVED}
                initialPublished={[{ id: "p1", name: "Friday chaos", ruleset: SAMPLE_SAVED[0].ruleset, votes: 12, hidden: false }]}
              />
            </div>
          </Frame>
          <Frame label="/rulesets: Popular, with a voted, an own and a removed-author card">
            <RulesetMarketView
              sort="popular"
              onSort={noop}
              rulesets={SAMPLE_PUBLISHED}
              loadError={null}
              errors={{ p3: "Too many tries. Wait a minute." }}
              busy={NO_IDS}
              saved={new Set(["p1"])}
              reported={NO_IDS}
              onVote={noop}
              onSave={noop}
              onReport={noop}
              sharing={new Set(["p2"])}
              onToggleShare={noop}
              renderShare={SAMPLE_SHARE}
            />
          </Frame>
          <Frame label="/rulesets: loading and empty">
            <RulesetMarketView sort="new" onSort={noop} rulesets={null} loadError={null} errors={{}} busy={NO_IDS} saved={NO_IDS} reported={NO_IDS} onVote={noop} onSave={noop} onReport={noop} sharing={NO_IDS} onToggleShare={noop} renderShare={SAMPLE_SHARE} />
            <RulesetMarketView sort="new" onSort={noop} rulesets={[]} loadError={null} errors={{}} busy={NO_IDS} saved={NO_IDS} reported={NO_IDS} onVote={noop} onSave={noop} onReport={noop} sharing={NO_IDS} onToggleShare={noop} renderShare={SAMPLE_SHARE} />
          </Frame>
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-ft-display text-[22px]">/play: start a table and join by code</h3>
        <div className="flex flex-wrap items-start gap-6">
          <Frame label="Create (Beginner) and join, empty">
            <CreateDemo />
          </Frame>
          <Frame label="Create (Expert, house rules open), create error">
            <CreateDemo
              open
              initial={{ ruleset: "custom", custom: presetRuleset("advanced"), stealing: true, prison: withTableLevel({ slap: true }, "expert") }}
              createError="You started a lot of tables just now. Try again in a minute."
            />
          </Frame>
          <Frame label="Join by code with an error, creating state">
            <CreateDemo code="K7QX" joinError="No table has that code. Check it and try again." creating />
          </Frame>
          <Frame label="Join: full code, joining state">
            <CreateDemo code="K7QXBD" joining />
          </Frame>
        </div>
        <div className="mt-6">
          <Frame wide label="Wide layout (1000px frame; two columns)">
            <CreateDemo open />
          </Frame>
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-ft-display text-[22px]">Lobby</h3>
        <div className="flex flex-wrap items-start gap-6">
          <Frame label="Host, 1 player (Beginner table chip), chat empty">
            <Lobby players={1} />
          </Frame>
          <Frame label="Host, 3 players, Expert table chip and house rules, chat with messages">
            <Lobby players={3} expert houseRules messages={CHAT} canShare />
          </Frame>
          <Frame label="Host, 4 players: table full, start error">
            <Lobby players={4} messages={CHAT} copied startError="This room has more than four players. Create a new room." />
          </Frame>
          <Frame label="Guest (seated, not host), Expert table">
            <Lobby players={3} isHost={false} expert messages={CHAT} />
          </Frame>
          <Frame label="Host, starting">
            <Lobby players={2} starting />
          </Frame>
          <Frame label="SHIT series running: chip and letters on the seats (S, SHI, none)">
            <Lobby players={3} series={{ letters: { me: 1, u2: 3 }, over: false, officialShitheadId: null }} />
          </Frame>
          <Frame label="SHIT series over: official shithead named, the deal key starts a new series">
            <Lobby players={3} series={{ letters: { me: 1, u2: 4 }, over: true, officialShitheadId: "u2" }} />
          </Frame>
          <Frame label="SHIT series over, guest: waiting for the host to start a new series">
            <Lobby players={3} isHost={false} series={{ letters: { me: 1, u2: 4 }, over: true, officialShitheadId: "u2" }} />
          </Frame>
          <Frame label="League table, members only (Invite only, By request, or Public before the admin confirmed): the one-line notice for everyone">
            <Lobby players={3} rail="members" />
          </Frame>
          <Frame label="League table, Public league with outsider watching confirmed: members and signed-in players">
            <Lobby players={3} rail="signedIn" />
          </Frame>
          <Frame label="League table, someone seated is not in the league: the game cannot be watched (guest view)">
            <Lobby players={3} isHost={false} rail="blocked" />
          </Frame>
          <Frame label="League table, host switched watching off (guest view)">
            <Lobby players={3} isHost={false} rail="off" />
          </Frame>
          <Frame label="Watching switch (lobby editor, league rooms only): members only on, members and signed-in on, a non-member seated, off">
            <div className="space-y-4 rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-4 text-ft-ink">
              <RailSwitch on onChange={NOOP} />
              <RailSwitch on onChange={NOOP} audience="signedIn" />
              <RailSwitch on onChange={NOOP} outsiderSeated />
              <RailSwitch on={false} onChange={NOOP} />
            </div>
          </Frame>
          <Frame label="SHIT series switch (create form and lobby editor), off and on">
            <div className="space-y-4 rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-4 text-ft-ink">
              <SeriesSwitch on={false} onChange={NOOP} />
              <SeriesSwitch on onChange={NOOP} />
              <SeriesLetters count={0} tone="card" size="md" />
              <SeriesLetters count={2} tone="card" size="md" />
              <SeriesLetters count={4} tone="card" size="md" fresh />
            </div>
          </Frame>
        </div>
        <div className="mt-6">
          <Frame wide label="Wide layout (1000px frame; chat beside the table)">
            <Lobby players={3} expert houseRules messages={CHAT} />
          </Frame>
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-ft-display text-[22px]">Room not found, invite, practice setup</h3>
        <div className="flex flex-wrap items-start gap-6">
          <Frame label="Room not found">
            <RoomNotFound />
          </Frame>
          <Frame label="Invite (already felt, for comparison)">
            <RoomInvite roomId="00000000-0000-4000-8000-000000000000" state="joinable" hostName="Mara" hostAvatar="frog" seatCount={2} maxPlayers={MAX_PLAYERS} />
          </Frame>
          <Frame label="Practice setup (house rules open)">
            <PracticeSetup onStart={NOOP} defaultHouseRulesOpen />
          </Frame>
        </div>
      </div>
    </div>
  );
}
