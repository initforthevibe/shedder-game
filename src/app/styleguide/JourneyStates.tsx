"use client";

import { JourneyResultView } from "@/components/journey/JourneyResultView";
import { LevelSheetView } from "@/components/journey/LevelSheetView";
import { MapView } from "@/components/journey/MapView";
import { RoadView } from "@/components/journey/RoadView";
import { SeriesBreakView } from "@/components/journey/SeriesBreakView";
import { levelById } from "@/lib/journey/levels";
import type { JourneyProgress } from "@/lib/journey/progress";
import { journeyResult } from "@/lib/journey/result";
import { useState } from "react";
import { greetingFor, type Walk } from "@/lib/journey/walk";
import { createSeries, seriesFinishOrder, seriesReducer, seriesScoreText, type SeriesState } from "@/lib/journey/series";

/** The journey screens (DEV-594), every view with sample props. No storage, no network. */

const noop = () => {};
const WIN = ["you", "bot-1", "bot-2", "bot-3"];
const LOSE = ["bot-2", "bot-1", "you", "bot-3"];
const SECOND = ["bot-1", "you", "bot-2", "bot-3"];
const LAST = ["bot-2", "bot-1", "bot-3", "you"];

const FRESH: JourneyProgress = {};
const MIDWAY: JourneyProgress = { 1: 3, 2: 2, 3: 1, 4: 1 };
const FINISHED: JourneyProgress = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, i < 10 ? 3 : 2])) as JourneyProgress;

/** DEV-714 series samples: a 1v1 best of 3 against Harambe (the level is only a frame for the title). */
const DUEL_SEATS = ["you", "bot-1"];
const DUEL_NAMES = { you: "You", "bot-1": "Harambe" };
const FOUR_NAMES = { you: "You", "bot-1": "Glitter", "bot-2": "Disco Dancer", "bot-3": "Punk" };
function played(players: string[], orders: string[][]): SeriesState {
  return orders.reduce((s, finishedOrder) => seriesReducer(s, { type: "gameFinished", finishedOrder }), createSeries(players));
}

function Phone({ caption, children, scroll = false }: { caption: string; children: React.ReactNode; scroll?: boolean }) {
  return (
    <figure className="m-0 flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
      <figcaption className="max-w-[320px]">{caption}</figcaption>
      {/* A transform makes the frame the containing block of the fixed sheet and result screen. */}
      <div
        className={`relative h-[568px] w-[320px] rounded-[44px] border-[3px] border-ft-ink bg-ft-felt shadow-[0_6px_0_#0d0624] [transform:translateZ(0)] ${scroll ? "overflow-y-auto" : "overflow-hidden"}`}
      >
        {children}
      </div>
    </figure>
  );
}

function Won({ level, star, before, seen = new Set<string>() }: { level: number; star: 1 | 2 | 3; before: JourneyProgress; seen?: Set<string> }) {
  const result = journeyResult({ level, star, finishedOrder: WIN, before, seen })!;
  return <JourneyResultView result={result} autoFocus={false} onRetry={noop} onRoad={noop} />;
}


/** The walker on the road (DEV-767): replayable, no storage. Level 1 was just passed, the walker goes to level 2. */
function RoadWalkDemo() {
  const [run, setRun] = useState(0);
  const [walk, setWalk] = useState<Walk | null>({ from: 1, to: 2 });
  const [greeting, setGreeting] = useState<{ speaker: string; text: string } | null>(null);
  const replay = () => {
    setGreeting(null);
    setWalk(null);
    setRun((n) => n + 1);
    window.setTimeout(() => setWalk({ from: 1, to: 2 }), 30);
  };
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={replay} className="w-fit rounded-full border-[3px] border-ft-ink bg-ft-gold px-4 py-1.5 font-ft-display text-[16px] text-ft-ink">
        Replay the walk
      </button>
      <Phone caption="The road after passing level 1: your picture walks to level 2, then its host greets you (tap the balloon to close). Reduced motion: a cut." scroll>
        <RoadView
          key={run}
          progress={{ 1: 1 }}
          onOpen={noop}
          walker={{
            src: "/avatars/gorilla.webp",
            rest: 2,
            walk,
            onWalkEnd: () => {
              setWalk(null);
              setGreeting(greetingFor(2));
            },
            greeting,
            onGreetingDone: () => setGreeting(null),
            follow: false,
          }}
        />
      </Phone>
    </div>
  );
}

/** Arrow keys stay off in every sample: the style guide shows many maps at once. */
const SAMPLE = { keysActive: false, windowHeight: 300 } as const;
const YOU = "/avatars/gorilla.webp";

/**
 * The map window after a win (DEV-894): the mist lifts from the stop you passed (900 ms), then your picture
 * walks the painted path to the next stop and its host greets you. Replayable, no storage.
 */
function MapWalkDemo() {
  const [run, setRun] = useState(0);
  const [walk, setWalk] = useState<Walk | null>({ from: 3, to: 4 });
  const [greeting, setGreeting] = useState<{ speaker: string; text: string } | null>(null);
  const replay = () => {
    setGreeting(null);
    setWalk(null);
    setRun((n) => n + 1);
    window.setTimeout(() => setWalk({ from: 3, to: 4 }), 30);
  };
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={replay} className="w-fit rounded-full border-[3px] border-ft-ink bg-ft-gold px-4 py-1.5 font-ft-display text-[16px] text-ft-ink">
        Replay the fog lift and walk
      </button>
      <Phone caption="Map window, level 3 just passed: the mist lifts off the LAN bunker, your picture walks there with the camera following, then its host greets you (tap to close). Reduced motion: cuts." scroll>
        <MapView
          key={run}
          {...SAMPLE}
          progress={{ 1: 2, 2: 1, 3: 1 }}
          onOpen={noop}
          walker={{
            src: YOU,
            rest: 3,
            walk,
            onWalkEnd: () => {
              setWalk(null);
              setGreeting(greetingFor(4));
            },
            greeting,
            onGreetingDone: () => setGreeting(null),
          }}
        />
      </Phone>
    </div>
  );
}

export function JourneyStates() {
  const kitchen = levelById(1)!;
  const tavern = levelById(3)!;
  const casino = levelById(8)!;
  const casinoFloor = levelById(5)!;
  const lost = journeyResult({ level: 3, star: 2, finishedOrder: LOSE, before: MIDWAY, seen: new Set() })!;
  const monastery = levelById(6)!;
  const disco = levelById(5)!;
  const seriesYouLead = played(DUEL_SEATS, [["you", "bot-1"]]);
  const seriesTheyLead = played(DUEL_SEATS, [["bot-1", "you"]]);
  const seriesSquare = played(DUEL_SEATS, [["bot-1", "you"], ["you", "bot-1"]]);
  const seriesFour = played(["you", "bot-1", "bot-2", "bot-3"], [["bot-2", "you", "bot-1", "bot-3"]]);
  const seriesWon = played(DUEL_SEATS, [["bot-1", "you"], ["you", "bot-1"], ["you", "bot-1"]]);
  const seriesLost = played(DUEL_SEATS, [["bot-1", "you"], ["bot-1", "you"]]);
  const before6 = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } as const;
  const seriesWonResult = journeyResult({ level: 6, star: 1, finishedOrder: seriesFinishOrder(seriesWon, "you")!, before: before6, seen: new Set(["journey-first-steps", "journey-halfway-there"]) })!;
  const seriesLostResult = journeyResult({ level: 6, star: 1, finishedOrder: seriesFinishOrder(seriesLost, "you")!, before: before6, seen: new Set() })!;
  // DEV-713 soft pass: a level without a boss at star 1 passes when you do not finish last.
  const passedSecond = journeyResult({ level: 1, star: 1, finishedOrder: SECOND, before: FRESH, seen: new Set() })!;
  const passedThird = journeyResult({ level: 7, star: 1, finishedOrder: LOSE, before: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, seen: new Set() })!;
  const lostLastSoft = journeyResult({ level: 2, star: 1, finishedOrder: LAST, before: { 1: 1 }, seen: new Set() })!;
  const lostSecondBoss = journeyResult({ level: 5, star: 1, finishedOrder: SECOND, before: { 1: 1, 2: 1, 3: 1, 4: 1 }, seen: new Set() })!;
  return (
    <div className="flex flex-wrap items-start gap-8">
      <Phone caption="Map window, a new player: you stand on Grandma's Kitchen, everything below is under the mist. The castle and its empty Ace slots sit in the strip above." scroll>
        <MapView {...SAMPLE} progress={FRESH} onOpen={noop} walker={{ src: YOU, rest: 1, walk: null }} />
      </Phone>
      <Phone caption="Map window, midway: four stops beaten, Disco Inferno next (pulsing); the up and down keys walk between stops, the card under the window plays the stop you stand on." scroll>
        <MapView {...SAMPLE} progress={MIDWAY} onOpen={noop} walker={{ src: YOU, rest: 5, walk: null }} />
      </Phone>
      <Phone caption="Map window, walked back to the Festival: a beaten stop with its stars on the card, Play replays it for more stars." scroll>
        <MapView {...SAMPLE} progress={MIDWAY} onOpen={noop} walker={{ src: YOU, rest: 2, walk: null }} />
      </Phone>
      <Phone caption="Map window, frontier bump: press the down key (or swipe up on the window). Your picture bumps and the balloon says which level to beat first." scroll>
        <MapView {...SAMPLE} progress={MIDWAY} onOpen={noop} walker={{ src: YOU, rest: 5, walk: null }} />
      </Phone>
      <Phone caption="Map window, ten levels beaten: four Aces glow in the strip, no mist left, the Golden Throne next." scroll>
        <MapView {...SAMPLE} progress={{ ...FINISHED, 11: 0 }} onOpen={noop} walker={{ src: YOU, rest: 11, walk: null }} />
      </Phone>
      <Phone caption="Map window, every level beaten: the whole map, bosses wear a crown, the card says All beaten." scroll>
        <MapView {...SAMPLE} progress={FINISHED} onOpen={noop} walker={{ src: YOU, rest: 11, walk: null }} />
      </Phone>
      <Phone caption="Map window without the mist (slice 1 on its own): locked stops show; tapping one bumps." scroll>
        <MapView {...SAMPLE} fog={false} progress={MIDWAY} onOpen={noop} walker={{ src: YOU, rest: 5, walk: null }} />
      </Phone>
      <Phone caption="The map when its images cannot load: the plain road takes over with the same stops." scroll>
        <MapView {...SAMPLE} progress={MIDWAY} onOpen={noop} images={["/journey/missing-map-top.webp", "/journey/missing-map-bottom.webp"]} />
      </Phone>
      <MapWalkDemo />
      <Phone caption="The road, a new player: level 1 pulses, the rest are locked." scroll>
        <RoadView progress={FRESH} onOpen={noop} />
      </Phone>
      <Phone caption="The road, midway: three beaten levels with their stars, level 5 next." scroll>
        <RoadView progress={MIDWAY} onOpen={noop} />
      </Phone>
      <Phone caption="The road, every level beaten: bosses wear a crown, no level pulses." scroll>
        <RoadView progress={FINISHED} onOpen={noop} />
      </Phone>

      <Phone caption="The road, ten levels beaten: all four Aces glow on the castle gate, level 11 next." scroll>
        <RoadView progress={{ ...FINISHED, 11: 0 }} onOpen={noop} />
      </Phone>
      <Phone caption="The road, two Aces collected (Glitter and Harambe beaten): two slots still empty on the castle gate." scroll>
        <RoadView progress={{ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }} onOpen={noop} />
      </Phone>

      <RoadWalkDemo />
      <Phone caption="Level sheet, level 1, new player: star 1 open, stars 2 and 3 locked.">
        <LevelSheetView level={kitchen} progress={FRESH} star={1} onStar={noop} onPlay={noop} onClose={noop} />
      </Phone>
      <Phone caption="Level sheet, level 3 at star 2 chosen (star 1 beaten): what star 2 changes, from the real config difference.">
        <LevelSheetView level={tavern} progress={{ 1: 1, 2: 1, 3: 1 }} star={2} onStar={noop} onPlay={noop} onClose={noop} />
      </Phone>
      <Phone caption="Level sheet, level 3 at star 3 chosen (all earned): Expert and a power changed.">
        <LevelSheetView level={tavern} progress={{ 1: 3, 2: 3, 3: 2 }} star={3} onStar={noop} onPlay={noop} onClose={noop} />
      </Phone>
      <Phone caption="Level sheet with power-ups owned (DEV-1165): the Bring row, blue toggle keys; Extra Draw is switched on (rests pressed), Joker Blocker and Starting Joker are off.">
        <LevelSheetView level={casinoFloor} progress={{ 1: 1, 2: 1, 3: 1, 4: 1 }} star={1} onStar={noop} inventory={{ blockers: 1, draws: 2, startJokers: 1 }} initialOn={new Set(["draws"])} onPlay={noop} onClose={noop} />
      </Phone>
      <Phone caption="Level sheet, level 5 at star 3 with power-ups owned: the picker gives way to one line.">
        <LevelSheetView level={casinoFloor} progress={{ 1: 1, 2: 1, 3: 1, 4: 1, 5: 2 }} star={3} onStar={noop} inventory={{ blockers: 1, draws: 2, startJokers: 1 }} onPlay={noop} onClose={noop} />
      </Phone>
      <Phone caption="Level sheet, a locked level: what opens it, no Play key.">
        <LevelSheetView level={casino} progress={MIDWAY} star={1} onStar={noop} onPlay={noop} onClose={noop} />
      </Phone>

      <Phone caption="Level sheet, level 8 open (level 7 beaten): Card Shark is a blurred mystery, name and intro speaker hidden as ???.">
        <LevelSheetView level={casino} progress={{ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 }} star={1} onStar={noop} onPlay={noop} onClose={noop} />
      </Phone>
      <Phone caption="Level sheet, level 8 beaten: Card Shark is unlocked, sharp and named again.">
        <LevelSheetView level={casino} progress={{ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }} star={1} onStar={noop} onPlay={noop} onClose={noop} />
      </Phone>
      <Phone caption="Level sheet, level 11 open (level 10 beaten): the Shark and the Reaper are sharp, Lord Shithead is still a mystery.">
        <LevelSheetView level={levelById(11)!} progress={{ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1 }} star={1} onStar={noop} onPlay={noop} onClose={noop} />
      </Phone>

      <Phone caption="Result, won the first time (DEV-906): outro line, one star, the First steps reward, the line pointing to Grandma's news, Continue (no Next level) and a retry at star 2.">
        <Won level={1} star={1} before={FRESH} />
      </Phone>
      <Phone caption="Result, first pass of level 4 (DEV-1165): Punk hands over a Joker Blocker and a Starting Joker, and the New line lists them.">
        <Won level={4} star={1} before={{ 1: 1, 2: 1, 3: 1 }} seen={new Set(["journey-first-steps"])} />
      </Phone>
      <Phone caption="Result, first pass of level 3 (DEV-1165): the New line lists 2 Extra Draws.">
        <Won level={3} star={1} before={{ 1: 1, 2: 1 }} seen={new Set(["journey-first-steps"])} />
      </Phone>
      <Phone caption="Result, star 2 on a level already beaten: no story beat waits, so no Grandma line; Continue and star 3.">
        <Won level={3} star={2} before={{ 1: 1, 2: 1, 3: 1 }} seen={new Set(["journey-first-steps"])} />
      </Phone>
      <Phone caption="Result, beat level 8: the Card Shark reward. The picture starts as the mystery look and sharpens (the reveal); not blurred at rest.">
        <Won level={8} star={1} before={{ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 }} seen={new Set(["journey-first-steps", "journey-halfway-there"])} />
      </Phone>
      <Phone caption="Result, three stars on the last level: Gold standard and the Golden Goose, the road's end.">
        <Won level={11} star={3} before={{ ...FINISHED, 11: 2 }} />
      </Phone>
      <Phone caption="Result, not this time: a kind line, Try again, Quit.">
        <JourneyResultView result={lost} autoFocus={false} onRetry={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Result, passed (soft level, star 1): 2nd place on level 1. Level passed!, one star, a friendly line instead of the outro, the First steps reward and Continue.">
        <JourneyResultView result={passedSecond} autoFocus={false} onRetry={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Result, passed in 3rd place on level 7 (no boss): the next level opens, Grandma has news on the map.">
        <JourneyResultView result={passedThird} autoFocus={false} onRetry={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Result, last on a soft level (level 2, star 1): finishing last is still a loss.">
        <JourneyResultView result={lostLastSoft} autoFocus={false} onRetry={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Result, 2nd place on a boss level (level 5, Glitter): boss levels need the win, so it is a loss.">
        <JourneyResultView result={lostSecondBoss} autoFocus={false} onRetry={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Series break (DEV-714, best of 3, 1v1): you took game 1, you lead 1-0. Deal game 2 or go back to the road.">
        <SeriesBreakView level={monastery} series={seriesYouLead} names={DUEL_NAMES} autoFocus={false} onNextGame={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Series break: the boss took game 1. One lost game is not the end of the run.">
        <SeriesBreakView level={monastery} series={seriesTheyLead} names={DUEL_NAMES} autoFocus={false} onNextGame={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Series break: 1-1, all square, the decider is next.">
        <SeriesBreakView level={monastery} series={seriesSquare} names={DUEL_NAMES} autoFocus={false} onNextGame={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Series break with four seats: one row per player, first to 2 wins.">
        <SeriesBreakView level={disco} series={seriesFour} names={FOUR_NAMES} autoFocus={false} onNextGame={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Result of a won series (2-1 after losing game 1): the usual win screen with the series score under the title.">
        <JourneyResultView result={seriesWonResult} seriesLine={`Series: ${seriesScoreText(seriesWon, DUEL_NAMES)}`} autoFocus={false} onRetry={noop} onRoad={noop} />
      </Phone>
      <Phone caption="Result of a lost series (0-2): the level is lost, Try again starts a new series.">
        <JourneyResultView result={seriesLostResult} seriesLine={`Series: ${seriesScoreText(seriesLost, DUEL_NAMES)}`} autoFocus={false} onRetry={noop} onRoad={noop} />
      </Phone>
    </div>
  );
}
