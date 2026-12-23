import { Tile } from "@/components/ui/Tile";
import { PillButton } from "@/components/ui/PillButton";
import {
  BotsDemo,
  BurnDemo,
  CastRowDemo,
  ChatDemo,
  CustomRulesDemo,
  LastOneDemo,
  LeagueDemo,
  LeagueRulesDemo,
  PlayHigherDemo,
  PointsDemo,
  SetupDemo,
  SoundDemo,
  VisibilityDemo,
} from "./BentoDemos";

/**
 * Tile heights: one, two or three rows of a column (two rows + a gap = H2, and so on). Fixed from
 * 900px, where the columns must line up; a minimum below it, so a phone tile grows to fit.
 */
const H1 = "min-h-[170px] min-[900px]:h-[170px]";
const H2 = "min-h-[356px] min-[900px]:h-[356px]";
const H3 = "min-h-[542px] min-[900px]:h-[542px]";
/** How to play: four steps of one height, two by two (the deal needs the most room). */
const STEP = "min-h-[440px] min-[700px]:h-[440px]";

const SECTION = "mx-auto max-w-[1180px] scroll-mt-4 px-4 pb-[30px] pt-16 min-[900px]:px-[34px]";
const GRID = "grid grid-cols-1 gap-4 min-[900px]:grid-cols-3";
const COLUMN = "flex flex-col gap-4";

export function SectionHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mx-auto mb-[34px] max-w-[720px] text-center">
      <h2 className="font-ft-display text-[36px] leading-[1.02] min-[900px]:text-[50px]">{title}</h2>
      <p className="mt-3 text-[19px] font-medium opacity-80">{sub}</p>
    </div>
  );
}

/** Decoration inside a tile: hidden from screen readers (the tile's title and caption say it). */
function Demo({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden="true" className="contents">
      {children}
    </div>
  );
}

/**
 * How to play: the game in four steps, in playing order. The details live on /rules, one key away
 * (the seven rule cards left the homepage in DEV-1238; `#how-it-plays` stays for old links).
 */
export function HowToPlaySection() {
  return (
    <section id="how-it-plays" className={SECTION}>
      <SectionHead title="Learn it in one round" sub="Four steps from the deal to the Shithead." />
      <div className="grid grid-cols-1 gap-4 min-[700px]:grid-cols-2">
        <Tile title="1. Deal" titleAs="h3" pattern="suits" className={STEP} caption="Three down, three up, three in hand" sub="The classic setup, dealt for you">
          <Demo>
            <SetupDemo />
          </Demo>
        </Tile>
        <Tile title="2. Play higher" titleAs="h3" tone="teal" pattern="check" className={STEP} caption="Always match the card value or play higher" sub="Unless a power card says otherwise. Can't? Then you eat the whole pile.">
          <Demo>
            <PlayHigherDemo />
          </Demo>
        </Tile>
        <Tile title="3. Power cards" titleAs="h3" tone="gold" pattern="stripes" className={STEP} caption="Tens burn the pile" sub="Twos reset it. Jokers make enemies.">
          <Demo>
            <BurnDemo />
          </Demo>
        </Tile>
        <Tile title="4. Don't be last" titleAs="h3" pattern="dots" className={STEP} caption="Empty your hand, then your table cards" sub="The last one holding cards is the Shithead.">
          <Demo>
            <LastOneDemo />
          </Demo>
        </Tile>
      </div>
      <div className="mt-6 flex justify-center">
        <PillButton variant="secondary" href="/rules">
          Read all the rules
        </PillButton>
      </div>
    </section>
  );
}

/** What you get: the app's features, nothing about the rules. */
export function FeaturesSection() {
  return (
    <section id="features" className={SECTION}>
      <SectionHead
        title="Everything a real card night has"
        sub="Loud friends, house rules and a sound for every bad decision."
      />
      <div className={GRID}>
        <div className={COLUMN}>
          <Tile title="Table talk" titleAs="h3" className={H3} caption="Trash talk included" sub="Chat and emotes at the table">
            <Demo>
              <ChatDemo />
            </Demo>
          </Tile>
        </div>
        <div className={COLUMN}>
          <Tile title="Your house rules" titleAs="h3" tone="pink" pattern="stripes" className={H2} caption="Put the powers on any card" sub="Pick the jokers, save your ruleset">
            <Demo>
              <CustomRulesDemo />
            </Demo>
          </Tile>
          <Tile className={H1}>
            <Demo>
              <SoundDemo />
            </Demo>
          </Tile>
        </div>
        <div className={COLUMN}>
          <Tile title="Solo mode" titleAs="h3" className={H2} caption="Practice against one to three bots" sub="Practice needs no account">
            <BotsDemo />
          </Tile>
          <Tile title="The cast" titleAs="h3" pattern="dots" className={H1}>
            <Demo>
              <CastRowDemo />
            </Demo>
          </Tile>
        </div>
      </div>
    </section>
  );
}

/** Leagues: how a league keeps score, and the way in. */
export function LeagueSection() {
  return (
    <section id="leagues" className={SECTION}>
      <SectionHead title="Keep the score" sub="Start a league with your friends. Every game counts, all season long." />
      <div className={GRID}>
        <div className={COLUMN}>
          <Tile title="The leaderboard" titleAs="h3" tone="teal" pattern="check" className={H3} caption="Who's on top, who's the Shithead" sub="This month and this year">
            <Demo>
              <LeagueDemo />
            </Demo>
          </Tile>
        </div>
        <div className={COLUMN}>
          <Tile title="Points" titleAs="h3" tone="gold" pattern="stripes" className={H2} caption="4, 2, 1 and nothing for last" sub="Ties go to fewer Shithead finishes">
            <Demo>
              <PointsDemo />
            </Demo>
          </Tile>
          <Tile title="Who can join" titleAs="h3" className={H1}>
            <Demo>
              <VisibilityDemo />
            </Demo>
          </Tile>
        </div>
        <div className={COLUMN}>
          <Tile title="Your rules" titleAs="h3" tone="pink" pattern="dots" className={H2} caption="Standard or your own special cards" sub="Every league game plays the same rules">
            <Demo>
              <LeagueRulesDemo />
            </Demo>
          </Tile>
          <Tile className={H1}>
            <div className="flex flex-col items-center gap-3 pb-[18px] text-center">
              <span className="text-[18px] font-extrabold">Got a group chat?</span>
              <PillButton size="sm" href="/leagues/new">
                Start a league
              </PillButton>
            </div>
          </Tile>
        </div>
      </div>
    </section>
  );
}
