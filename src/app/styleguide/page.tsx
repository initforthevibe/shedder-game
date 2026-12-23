import type { Viewport } from "next";
import { FeltPage } from "@/components/ui/FeltPage";
import { FtWordmark } from "@/components/ui/FtWordmark";
import { PillButton } from "@/components/ui/PillButton";
import { PRESS, PRESS_CLASS } from "@/components/ui/press";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { CardButton } from "@/components/table/CardButton";
import { ActionBarStates, LowerPanelStates } from "./ActionBarStates";
import { HandToolsStates } from "./HandToolsStates";
import { TipStates } from "./TipStates";
import { GroupedHandStates } from "./GroupedHandStates";
import { JumpBarStates } from "./JumpBarStates";
import { DesktopSizeStates } from "./DesktopSizeStates";
import { EmoteStates } from "./EmoteStates";
import { BubbleSeatStates } from "./BubbleSeatStates";
import { RibbonStates } from "./RibbonStates";
import { CrownStates } from "./CrownStates";
import { NominatedStates } from "./NominatedStates";
import { ActionZoneStates } from "./ActionZoneStates";
import { HandModuleStates } from "./HandModuleStates";
import { JokerStandoffStates } from "./JokerStandoffStates";
import { NameTagStates, PulseStates, SkippedRestartDemo, SkippedStates } from "./SeatExtrasStates";
import { ChatStates, DesktopFrameStates } from "./ChatStates";
import { LobbyPlayStates } from "./LobbyPlayStates";
import { MomentStates } from "./MomentStates";
import { BurnStates } from "./BurnStates";
import { PopupStates } from "./PopupStates";
import { ShowdownStates } from "./ShowdownStates";
import { TaxStates } from "./TaxStates";
import { GameOverStates } from "./GameOverStates";
import { LeagueStates } from "./LeagueStates";
import { InvitePanelStates } from "./InvitePanelStates";
import { RulesetPageStates } from "./RulesetPageStates";
import { AvatarUploadStates } from "./AvatarUploadStates";
import { AchievementStates } from "./AchievementStates";
import { JourneyUnlockStates } from "./JourneyUnlockStates";
import { CutsceneVideoStates } from "./CutsceneVideoStates";
import { BossIntroStates } from "./BossIntroStates";
import { TableSkinStates } from "./TableSkinStates";
import { DialogueSceneStates } from "./DialogueSceneStates";
import { PlayerProfileStates } from "./PlayerProfileStates";
import { ModerationStates } from "./ModerationStates";
import { FriendsStates } from "./FriendsStates";
import { JourneyStates } from "./JourneyStates";
import { RailStates } from "./RailStates";
import { Tile } from "@/components/ui/Tile";
import { Stamp } from "@/components/ui/Stamp";
import { Burst } from "@/components/ui/Burst";
import { AvatarRing } from "@/components/ui/AvatarRing";
import type { Pattern, Tone } from "@/components/ui/tone";

export const metadata = { robots: { index: false } };
export const viewport: Viewport = { themeColor: "#24104a" };

const TONES: Tone[] = ["panel", "cream", "gold", "teal", "pink", "blue", "hero"];
const PATTERNS: Pattern[] = ["suits", "stripes", "check", "dots", "sunburst"];
const SIZES = ["sm", "md", "lg"] as const;
const VARIANTS = ["primary", "secondary", "danger"] as const;
const TABLE_SIZES = ["xs", "sm", "hand"] as const;
const TABLE_STATES = ["idle", "selected", "swap", "dimmed"] as const;
const FACES = ["K♠", "10♥", "7♦", "A♣"];

const KEY_TONES = [
  { name: "cream", face: "bg-ft-cream text-ft-ink" },
  { name: "gold", face: "bg-ft-gold text-ft-ink" },
  { name: "red", face: "bg-ft-red text-white" },
  { name: "teal", face: "bg-ft-teal text-ft-ink" },
  { name: "pink", face: "bg-ft-pink text-ft-ink" },
  { name: "blue", face: "bg-ft-blue text-white" },
  { name: "dark", face: "bg-ft-panel text-ft-text" },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="mb-5 font-ft-display text-[28px] text-ft-gold">{title}</h2>
      {children}
    </section>
  );
}

export default function StyleguidePage() {
  return (
    <FeltPage>
      <main className="mx-auto max-w-[1100px] px-4 py-10">
        <Section title="Wordmark">
          <div className="flex flex-wrap items-end gap-10">
            <FtWordmark size="nav" />
            <FtWordmark size="hero" />
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-col gap-5">
            {VARIANTS.map((v) => (
              <div key={v} className="flex flex-wrap items-center gap-4">
                {SIZES.map((s) => (
                  <PillButton key={s} variant={v} size={s}>
                    {v} {s}
                  </PillButton>
                ))}
              </div>
            ))}
          </div>
        </Section>

        <Section title="Pressable keys">
          <p className="mb-5 max-w-[60ch] text-[15px] text-ft-text/85">
            Raised at rest: a face with a thick ink outline on a side in the same ink colour, so face and
            side read as one ink-edged block. Hovered it sinks halfway, pressed it sinks all the way and the side is gone; an on toggle rests pressed down; a disabled key rests raised but muted and never moves. Each row holds one depth still in
            rest, hover and pressed, then on, disabled and a live key.
          </p>
          <div className="flex flex-col gap-6">
            {(["lg", "md", "sm"] as const).map((d) => (
              <div key={d} className="flex flex-wrap items-center gap-5">
                <span className="w-24 font-ft-display text-[15px] text-ft-gold">
                  {d} · {PRESS.depth[d]}px
                </span>
                {(["rest", "hover", "active"] as const).map((state) => (
                  <span
                    key={state}
                    data-press={state === "rest" ? undefined : state}
                    className={`${PRESS_CLASS[d]} relative grid h-11 min-w-24 place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold px-4 font-ft-display text-[15px] text-ft-ink`}
                  >
                    {state}
                  </span>
                ))}
                <span aria-pressed="true" className={`${PRESS_CLASS[d]} relative grid h-11 min-w-24 place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold px-4 font-ft-display text-[15px] text-ft-ink`}>
                  on
                </span>
                <span aria-disabled="true" className={`${PRESS_CLASS[d]} relative grid h-11 min-w-24 place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream px-4 font-ft-display text-[15px] text-ft-ink`}>
                  disabled
                </span>
                <button
                  type="button"
                  className={`${PRESS_CLASS[d]} relative h-11 min-w-24 cursor-pointer rounded-full border-[3px] border-ft-ink bg-ft-cream px-4 font-ft-display text-[15px] text-ft-ink`}
                >
                  try me
                </button>
              </div>
            ))}
          </div>
          <h3 className="mb-3 mt-8 font-ft-display text-[20px] text-ft-text">Faces by tone (md, 5px): the side is always ink</h3>
          <div className="flex flex-col gap-6">
            {KEY_TONES.map((t) => (
              <div key={t.name} className="flex flex-wrap items-center gap-5">
                <span className="w-24 font-ft-display text-[15px] text-ft-gold">{t.name}</span>
                {(["rest", "hover", "active"] as const).map((state) => (
                  <span
                    key={state}
                    data-press={state === "rest" ? undefined : state}
                    className={`ft-press ft-press-md relative grid h-11 min-w-24 place-items-center rounded-full border-[3px] border-ft-ink px-4 font-ft-display text-[15px] ${t.face}`}
                  >
                    {state}
                  </span>
                ))}
                <button type="button" className={`ft-press ft-press-md relative h-11 min-w-24 cursor-pointer rounded-full border-[3px] border-ft-ink px-4 font-ft-display text-[15px] ${t.face}`}>
                  try me
                </button>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Playing cards">
          <div className="flex flex-wrap items-end gap-4">
            {FACES.map((c) => (
              <PlayingCard key={c} card={c} />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-end gap-4">
            {SIZES.map((s) => (
              <PlayingCard key={`up-${s}`} card="10♦" size={s} />
            ))}
            {SIZES.map((s) => (
              <PlayingCard key={`down-${s}`} card="" faceDown size={s} />
            ))}
          </div>
        </Section>

        <Section title="Table cards">
          <p className="mb-3 font-ft-body text-ft-text">
            Sizes xs (seat cards, 30x42), sm and hand (64x90). Face-up, then red backs, then purple backs.
          </p>
          <div className="flex flex-wrap items-end gap-4">
            {TABLE_SIZES.map((s) => (
              <PlayingCard key={`ta-${s}`} card="10♦" size={s} />
            ))}
            {TABLE_SIZES.map((s) => (
              <PlayingCard key={`tb-${s}`} card="K♠" size={s} />
            ))}
            {TABLE_SIZES.map((s) => (
              <PlayingCard key={`tj-${s}`} card="JOKER" size={s} />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-end gap-4">
            {TABLE_SIZES.map((s) => (
              <PlayingCard key={`tr-${s}`} card="" faceDown size={s} />
            ))}
            {TABLE_SIZES.map((s) => (
              <PlayingCard key={`tp-${s}`} card="" faceDown back="red" size={s} />
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-end gap-8 pt-4">
            {TABLE_STATES.map((st) => (
              <div key={st} className="flex flex-col items-center gap-3">
                <CardButton card={{ id: `sg-${st}`, rank: "7", suit: "S" }} size="hand" state={st} />
                <span className="font-ft-body text-[14px] text-ft-text">{st}</span>
              </div>
            ))}
            <div className="flex flex-col items-center gap-3">
              <CardButton card={{ id: "sg-dis", rank: "Q", suit: "H" }} size="hand" disabled />
              <span className="font-ft-body text-[14px] text-ft-text">disabled</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <CardButton card={{ id: "sg-jk", rank: "JOKER", suit: "X" }} size="hand" />
              <span className="font-ft-body text-[14px] text-ft-text">joker</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <CardButton card={{ id: "sg-fd", rank: "4", suit: "C" }} size="hand" faceDown label="Face-down card 2" />
              <span className="font-ft-body text-[14px] text-ft-text">face-down</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <div className="flex gap-1">
                <CardButton card={{ id: "sg-x1", rank: "9", suit: "D" }} size="xs" />
                <CardButton card={{ id: "sg-x2", rank: "JOKER", suit: "X" }} size="xs" />
                <CardButton card={{ id: "sg-x3", rank: "10", suit: "H" }} size="xs" faceDown />
              </div>
              <span className="font-ft-body text-[14px] text-ft-text">xs buttons</span>
            </div>
          </div>
        </Section>

        <Section title="Table action bar states">
          <p className="mb-3 font-ft-body text-ft-text">
            The phone table&apos;s action bar, full width, with the Hand key on (it steps aside while a
            steal or counter pill shows). Check at 320 and 375 wide.
          </p>
          <ActionBarStates />
        </Section>

        <Section title="Lower panel, hand and empty hand">
          <p className="mb-3 font-ft-body text-ft-text">
            The lower panel keeps one height for every seated player still in the game, so the felt never
            grows when your hand empties. Status line and action bar stay at the same offsets from the
            top; the room the hand left is air under the keys.
          </p>
          <LowerPanelStates />
        </Section>

        <Section title="Hand key and panel">
          <p className="mb-3 font-ft-body text-ft-text">
            Replaces the Sort and Group chips (2+ cards in hand). A gold dot while the hand is sorted or
            grouped. The panel opens upward: Order (three-way) and Group same ranks, every control 44px tall.
          </p>
          <HandToolsStates />
        </Section>

        <Section title="First-time tips">
          <p className="mb-3 font-ft-body text-ft-text">
            One balloon at a time, the first time its moment happens on a device. On the table it sits
            right next to what it is about, tail pointing at it. Got it ends a tip; Hide tips turns
            them off (Menu, Tips, brings them back).
          </p>
          <TipStates />
        </Section>

        <Section title="Grouped hand row and stack chooser">
          <p className="mb-3 font-ft-body text-ft-text">
            Group by rank: a stack shows its top card and a gold count (×3, or 2/4 when partly picked).
            Jokers never group. Check at 320 and 375 wide.
          </p>
          <GroupedHandStates />
        </Section>

        <Section title="Jump bar and pick-up marks">
          <p className="mb-3 font-ft-body text-ft-text">
            A long hand (16+ cards, Group off) gets a bar of rank chips; a tap scrolls the row. After a
            pick-up the arrived cards carry a gold dot and a +N burst shows for about a second. Check at
            320 and 375 wide.
          </p>
          <JumpBarStates />
        </Section>

        <Section title="Emote button and seat bubbles">
          <p className="mb-3 font-ft-body text-ft-text">
            A 44px round button; the panel opens upward, four per row, and scrolls if the list grows. Seat
            bubbles share the cream frame, ink outline and tail; the balloon is the SHITHEAD! call-out.
          </p>
          <EmoteStates />
        </Section>

        <Section title="Reaction bubbles on seats">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            A reaction bubble&apos;s tail points at the avatar&apos;s centre line: its horizontal centre for a bubble
            above or below, its vertical centre for the across seat&apos;s bubble beside it. Bubbles keep their lean (your
            place grows up and to the left, away from the Burned counter); only the tail moves, and the bubble shifts just
            enough when the tail would reach its rounded corner. Above the ribbon, clamped to the table column.
          </p>
          <BubbleSeatStates />
        </Section>

        <Section title="Shithead ribbon">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            Last round&apos;s shithead (and the shithead paying the stupid tax) wears a red ribbon curved along the top
            of the avatar ring, its folded tails tucked behind the ring. It scales with the avatar in every size tier and
            never changes the seat&apos;s layout. &ldquo;Your turn&rdquo; moves to the left (under 375px wide onto the
            &ldquo;You&rdquo; line), an opponent&apos;s Ready becomes a teal check at the lower left, the finishing place
            sits at the bottom right, and bubbles above the character rise clear of the ribbon. Below: a toggle (the
            avatar is not remounted), the across seat against the felt&apos;s top edge, and your place with and
            without &ldquo;Your turn&rdquo;. The phone row follows the window height (40px avatars under 720px tall,
            52px from there).
          </p>
          <RibbonStates />
        </Section>

        <Section title="Winner's crown">
          <p className="mb-3 font-ft-body text-ft-text">
            The first player out wears a crown on top of the avatar for the rest of the game, on every seat
            view. Sized in avatar units; sits above the Shithead ribbon when both show.
          </p>
          <CrownStates />
        </Section>

        <Section title="Nominated">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            While a player owes an answer to an Ace nomination (a 2, 5, Ace or Joker, or eat the pile), everyone sees a
            pink tag and a sticker hand pointing at them from the table&apos;s centre side, jabbing gently (still under
            reduced motion). On your own place the tag replaces &ldquo;Your turn&rdquo;. It goes the moment they answer,
            eat the pile or time out.
          </p>
          <NominatedStates />
        </Section>

        <Section title="Action zone cue">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            On your turn the cards you must play from (your hand, then your face-up cards, then the face-down ones) glow
            in the same gold as the turn ring on your picture. Another seat&apos;s turn dims your cards a little. Only
            box-shadow and opacity change, so nothing moves; reduced motion keeps the glow and drops the pulse.
          </p>
          <ActionZoneStates />
        </Section>

        <Section title="Hand module">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            Under the table, one rounded panel holds the action bar and your hand. It is set in 12px from the screen
            like the felt, so its outline is never cut off, and it is a dark indigo with fine fading lines, darker than the table, so the
            table stays the playing area. On your turn its border turns gold when the hand is where you act. With an
            empty hand it keeps its height and shows a quiet hint. Phone and desktop only; landscape has no module.
          </p>
          <HandModuleStates />
        </Section>

        <Section title="Joker stand-off">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            While a joker stand-off window is open, everyone sees two seats marked. The receiver, who eats the pile if
            nobody counters, gets the pointing hand and a red &ldquo;Will eat shit&rdquo; tag; the aggressor, who threw
            the latest joker, a blue &ldquo;Aggressor&rdquo; tag. Same places as the Nominated tag (on your own place on
            desktop, the &ldquo;Your turn&rdquo; spot). A counter moves both; they go the moment the window ends.
          </p>
          <JokerStandoffStates />
        </Section>

        <Section title="Name tags">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            Every seat&apos;s name is a cream tag with ink text (gold on the active seat), as tall as the old name line so
            nothing moves. Long names end in an ellipsis inside the seat&apos;s width; the full name is in the seat&apos;s
            label. The hand-count badge sits clear above it.
          </p>
          <NameTagStates />
        </Section>

        <Section title="Turn ring">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            The active seat&apos;s gold ring breathes: a soft gold glow grows out of the ring and fades, about every 2
            seconds (box-shadow only). Under reduced motion it stays a still ring.
          </p>
          <PulseStates />
        </Section>

        <Section title="Skipped">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            Every seat a skip passes over (an 8, a counter-eight, a joker thrown out on an empty table) shows a
            &ldquo;Skipped&rdquo; pill with the no-entry sign across the avatar&apos;s lower edge for 2 seconds, on every
            screen; a new skip restarts it. Several skipped seats show at once. No animation.
          </p>
          <SkippedStates />
          <div className="mt-6">
            <SkippedRestartDemo />
          </div>
        </Section>

        <Section title="Chat, play log and rules sheet">
          <p className="mb-6 max-w-[560px] font-ft-body text-[15px] text-ft-text/80">
            The content of the table sheets, in frames the size of the sheet body. Chat has mine in gold on the right,
            the others in cream with an avatar, grouped by sender, and play-log lines as quiet chips. The input row
            stays pinned. The live chat needs a signed-in room, so it is shown here with sample messages.
          </p>
          <ChatStates />
          <div className="mt-10">
            <DesktopFrameStates />
          </div>
        </Section>

        <Section title="Moment stickers and confetti">
          <p className="mb-6 max-w-[560px] font-ft-body text-[15px] text-ft-text/80">
            The short call-outs over the felt, held still: stickers sit over its centre, toasts under the top bar.
            None of them takes a tap or reaches the hand row, the action bar or the status line.
          </p>
          <MomentStates />
        </Section>

        <Section title="Burn and steal moments">
          <p className="mb-6 max-w-[560px] font-ft-body text-[15px] text-ft-text/80">
            A burn from a play holds the table for 2.5 seconds: the pile as it burned, fanned out, with the cards that
            caused it ringed in gold and a tag naming the cause (the burn rank, four of a kind, or Steal! for a
            turn stolen out of turn). Over the last 0.6 seconds the pile burns away. A steal also puts a red &quot;Stole
            the turn&quot; pill on the stealer and a pink &quot;Turn stolen&quot; pill on the seat whose turn it was.
            Held still here; with reduced motion the ring does not pulse and the burn-away is a plain fade.
          </p>
          <BurnStates />
        </Section>

        <Section title="Interrupt pop-ups">
          <p className="mb-6 max-w-[560px] font-ft-body text-[15px] text-ft-text/80">
            The slap window, the joker stand-off and the ace nomination as a tile over the centre of the felt: the table
            stays visible around it, there is no dimming, and the hand row, action bar and status line are never
            covered. A countdown bar runs along the bottom edge and turns red in the last five seconds. When you must
            act, focus moves to the main button and a screen reader hears an alert; when you only watch, it is a
            polite announcement and nothing takes focus. The clocks are frozen here; tap SLAP! to see the next state.
          </p>
          <PopupStates />
        </Section>

        <Section title="Last mystery card showdown">
          <p className="mb-6 max-w-[560px] font-ft-body text-[15px] text-ft-text/80">
            When a player flips their very last face-down card: about 2.5 seconds of build-up (the felt dims, a purple
            card grows and wobbles, a drum roll builds), then the card flips and the pay-off shows for about 2.2
            seconds: confetti, a party blower and a gold burst for out, a sad trombone and a red sticker for eating the
            pile. It covers the centre of the felt only and takes no taps. With reduced motion there is no zoom or
            wobble, the same times hold.
          </p>
          <ShowdownStates />
        </Section>

        <Section title="Stupid tax">
          <p className="mb-6 max-w-[560px] font-ft-body text-[15px] text-ft-text/80">
            Before a new round the last winner takes one of the shithead&apos;s table cards and gives one of their own
            back, played on the felt. The winner sees the shithead&apos;s face-up and face-down cards in the centre
            (the card to take is ringed red), their own table cards and hand as buttons (the card to give is ringed
            teal), and a Swap button that stays off until both are picked. Everyone else sees the shithead&apos;s seat
            ringed red with a Shithead stamp, and the forfeit timer (red under 30 seconds).
          </p>
          <TaxStates />
        </Section>

        <Section title="Game over">
          <p className="mb-6 max-w-[560px] font-ft-body text-[15px] text-ft-text/80">
            When a round ends, a dark felt scrim and a panel cover the table. The headline depends on you
            (You win! in gold, You&apos;re the shithead in red with the mascot, Round over otherwise); the standings show
            league points (+4, +2, +1, +0), the winner&apos;s row gold, the shithead&apos;s row red with a stamp. The live
            host gets Run it back (it reads Dealing… while the request is out), a guest sees a waiting line, and practice
            has Play again and Quit. The table behind is inert while it shows.
          </p>
          <GameOverStates />
        </Section>

        <Section title="Desktop sizes and hand controls">
          <p className="mb-3 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            On a desktop window the table uses real, larger sizes in two tiers (under and over 820px of window
            height), chosen in one place (tableSizes.ts). A sliding hand gets a 54px gutter at each end with
            &ldquo;Earlier cards&rdquo; and &ldquo;Later cards&rdquo; buttons (about three cards a press, each hidden at its
            end), the mouse wheel scrolls it sideways while the pointer is over it, Enter or Space toggles a focused
            card and Escape clears the selection. With a mouse or pen, on your turn, a hand card (or the selection, or a
            selectable table card) can be dragged onto the pile: the pile shows the same &ldquo;Drop here&rdquo; ring for every
            card, a drop outside it or Escape cancels. Touch keeps tapping.
          </p>
          <DesktopSizeStates />
        </Section>

        <Section title="Play, lobby and practice setup">
          <LobbyPlayStates />
        </Section>

        <Section title="Invite panel (share sheet, link, QR)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-589: the invite panel in the room lobby and on the league page, with sample props. In a panel
            narrower than 480px (a phone) the QR code sits behind &ldquo;Show QR code&rdquo;; in a wider one it is shown by default. &ldquo;Share
            invite&rdquo; needs a browser share sheet and &ldquo;Message&rdquo; a touch device, so they are shown per state.
          </p>
          <InvitePanelStates />
        </Section>

        <Section title="Ruleset page (share link)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-1282: the public page of one published ruleset, with sample props. Signed out, Save copy and Play go to sign-in;
            Practice and Share work. Moderators also get Feature / Unfeature. An older ruleset shows no house line and no starting level.
          </p>
          <RulesetPageStates />
        </Section>

        <Section title="League screens">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            My leagues, the public directory, the create form, league detail and the leaderboard, drawn with sample
            props (no Supabase). Each frame fills the page width: narrow the window to 320 or 375 for the phone
            layout. The period switch and the form inputs work; the buttons do nothing.
          </p>
          <LeagueStates />
        </Section>

        <Section title="Your own picture (account)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            Uploading a profile picture (DEV-449): the owner sees their own file at once with a status pill; everyone
            else keeps seeing the character until a moderator approves it.
          </p>
          <AvatarUploadStates />
        </Section>

        <Section title="Achievements, level and streaks">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            The account page section (DEV-537) with sample data: a new player, a regular with monthly titles, and a
            long-time player. Derived from finished games, nothing stored.
          </p>
          <AchievementStates />
        </Section>

        <Section title="Characters, rings and badges (journey unlocks)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-595: the rarity rings (silver monthly, gold legendary, shimmering gold mythic), the picker with locked
            characters greyed and how to unlock them, and the badges with their pictures (the badge states above).
          </p>
          <JourneyUnlockStates />
        </Section>

        <Section title="Dialogue scene (the story)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-825: the visual-novel scene that plays the prologue and Grandma&apos;s intro. Each frame is frozen in one
            state; live, the text types in at about 40 characters a second, a tap completes the line or goes on, Skip
            (and Escape) ends it. Reduced motion shows whole lines and no bounce.
          </p>
          <DialogueSceneStates />
        </Section>

        <Section title="Story clip (between levels)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-906: the clip a story beat plays before Grandma calls, inline and without browser controls. Live it
            plays with sound; when the browser refuses, the poster asks for a tap. Under reduced motion nothing plays by
            itself. Skip (and Escape) ends it; at the end it holds with Continue. Muted in the style guide.
          </p>
          <CutsceneVideoStates />
        </Section>

        <Section title="Boss intro (before a boss fight)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-762: the first Play on a boss level shows the boss with a BOSS sticker, their name and their line; Fight!
            (or Escape) starts the game. With a clip it plays the clip; without one (as here), the first frame pushes in
            slowly. Static under reduced motion. The level sheet then offers Boss intro to watch it again.
          </p>
          <BossIntroStates />
        </Section>

        <Section title="Table skins">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-1009: the purple felt and the six boss tables (unlocked by beating the boss), each on the phone felt, the
            320px phone (corner stickers only) and landscape (colour and pattern only). Below: the picker with locked
            skins, on a boss level (disabled), and after a failed save.
          </p>
          <TableSkinStates />
        </Section>

        <Section title="Player profile popup">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            The card that opens when you tap a player&apos;s avatar or name at a live table (DEV-578): loading, loaded, no
            achievements yet, a removed player and a failed lookup. Practice bots are not tappable.
          </p>
          <PlayerProfileStates />
        </Section>

        <Section title="Report and block">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-592: the report sheet (reasons, note, Block this player too, confirmation), the Report and Block keys in the
            profile popup and on a profile page, the Blocked players list on the account page and the moderators&apos; Reports tab.
            The chat feed above shows the flag key beside other players&apos; messages.
          </p>
          <ModerationStates />
        </Section>

        <Section title="Followers, following and friend profiles">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-580: the Friends screen (tabs, rows, follow-back keys, empty, loading and failed states), the account
            page&apos;s Friends section with the Played with row, the Follow key, and a friend&apos;s profile page with the
            overview grid, achievements and the You vs them card. Sample data only.
          </p>
          <FriendsStates />
        </Section>

        <Section title="Journey: The Stolen Deck">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-594: the road (new, midway and finished), the level sheet with the star tier selector (open, earned and
            locked tiers; a locked level) and the result screen (won with and without rewards, the road&apos;s end, not
            this time). Sample progress only; the real screens read the device&apos;s local progress.
          </p>
          <JourneyStates />
        </Section>

        <Section title="League rail (spectating)">
          <p className="mb-5 max-w-[640px] font-ft-body text-[15px] text-ft-text/80">
            DEV-600, the spectator client: the strip that replaces the action bar, the standings when a game ends, and the
            full-screen states (loading, not allowed or missing, rail full, rate limited, signed out, error, ended). The
            whole read-only table, in all three layouts, is at /styleguide/rail.
          </p>
          <RailStates />
        </Section>

        <Section title="Tiles by tone">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {TONES.map((t) => (
              <Tile key={t} tone={t} title={t} caption="Caption goes here" sub="Smaller sub line" className="h-[220px]">
                <PlayingCard card="K♠" />
              </Tile>
            ))}
          </div>
        </Section>

        <Section title="Tiles by pattern">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PATTERNS.map((p) => (
              <Tile
                key={p}
                tone={p === "stripes" || p === "check" ? "gold" : "panel"}
                pattern={p}
                title={p}
                caption="Pattern tile"
                className="h-[220px]"
              />
            ))}
          </div>
        </Section>

        <Section title="Stamp and burst">
          <div className="relative flex min-h-[160px] flex-wrap items-center gap-10">
            <Stamp>New!</Stamp>
            <Stamp tone="pink">Pink stamp</Stamp>
            <div className="relative h-[130px] w-[130px]">
              <Burst>Deal me in</Burst>
            </div>
          </div>
        </Section>

        <Section title="Avatar ring">
          <div className="flex items-end gap-6">
            {[76, 48, 32].map((n) => (
              <AvatarRing key={n} src="/mascot/one-curl.webp" alt="One-curl mascot" size={n} />
            ))}
          </div>
        </Section>
      </main>
    </FeltPage>
  );
}
