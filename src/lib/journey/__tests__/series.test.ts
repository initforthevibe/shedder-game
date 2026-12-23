import { describe, expect, test } from "vitest";
import {
  createSeries,
  seriesDone,
  seriesFinishOrder,
  seriesGameNumber,
  seriesLeader,
  seriesHeadline,
  seriesReducer,
  seriesScore,
  seriesScoreText,
  winsNeeded,
  type SeriesState,
} from "../series";

const DUEL = ["you", "bot-1"];
const FOUR = ["you", "bot-1", "bot-2", "bot-3"];
const finish = (s: SeriesState, finishedOrder: string[]) => seriesReducer(s, { type: "gameFinished", finishedOrder });

describe("best of 3", () => {
  test("two wins take it", () => {
    expect(winsNeeded(3)).toBe(2);
  });

  test("a fresh series: 0-0, nobody leads, game 1, not done", () => {
    const s = createSeries(DUEL);
    expect(s.wins).toEqual({ you: 0, "bot-1": 0 });
    expect(seriesLeader(s)).toBeNull();
    expect(seriesGameNumber(s)).toBe(1);
    expect(seriesDone(s)).toBe(false);
    expect(seriesFinishOrder(s, "you")).toBeNull();
  });

  test("2-0 to you ends after two games", () => {
    let s = finish(createSeries(DUEL), ["you", "bot-1"]);
    expect(seriesLeader(s)).toBe("you");
    expect(seriesGameNumber(s)).toBe(2);
    expect(seriesDone(s)).toBe(false);
    s = finish(s, ["you", "bot-1"]);
    expect(s.winner).toBe("you");
    expect(seriesDone(s)).toBe(true);
    expect(seriesGameNumber(s)).toBe(2);
    expect(seriesFinishOrder(s, "you")).toEqual(["you", "bot-1"]);
  });

  test("losing one game is not losing the run: 0-1, then 2-1 to you", () => {
    let s = finish(createSeries(DUEL), ["bot-1", "you"]);
    expect(seriesLeader(s)).toBe("bot-1");
    expect(seriesDone(s)).toBe(false);
    s = finish(s, ["you", "bot-1"]);
    expect(seriesLeader(s)).toBeNull();
    expect(seriesGameNumber(s)).toBe(3);
    s = finish(s, ["you", "bot-1"]);
    expect(s.winner).toBe("you");
    expect(s.wins).toEqual({ you: 2, "bot-1": 1 });
    expect(s.games).toHaveLength(3);
  });

  test("a lost series puts you last in the result order", () => {
    let s = finish(createSeries(DUEL), ["bot-1", "you"]);
    s = finish(s, ["bot-1", "you"]);
    expect(s.winner).toBe("bot-1");
    expect(seriesFinishOrder(s, "you")).toEqual(["bot-1", "you"]);
  });

  test("with four seats: first out scores; a lost series is never a pass, even if you were 2nd in the decider", () => {
    let s = createSeries(FOUR);
    s = finish(s, ["bot-2", "you", "bot-1", "bot-3"]);
    s = finish(s, ["you", "bot-2", "bot-3", "bot-1"]);
    expect(seriesLeader(s)).toBeNull();
    s = finish(s, ["bot-2", "you", "bot-3", "bot-1"]);
    expect(s.winner).toBe("bot-2");
    expect(seriesFinishOrder(s, "you")).toEqual(["bot-2", "bot-3", "bot-1", "you"]);
  });

  test("a won series with four seats: you first, the others as they finished the decider", () => {
    let s = createSeries(FOUR);
    s = finish(s, ["you", "bot-1", "bot-2", "bot-3"]);
    s = finish(s, ["you", "bot-3", "bot-2", "bot-1"]);
    expect(seriesFinishOrder(s, "you")).toEqual(["you", "bot-3", "bot-2", "bot-1"]);
  });

  test("nothing changes after the series is decided, for an empty order or a stranger", () => {
    let s = finish(finish(createSeries(DUEL), ["you", "bot-1"]), ["you", "bot-1"]);
    expect(finish(s, ["bot-1", "you"])).toBe(s);
    s = createSeries(DUEL);
    expect(finish(s, [])).toBe(s);
    expect(finish(s, ["bot-9", "you"])).toBe(s);
  });

  test("the reducer never mutates its input", () => {
    const s = createSeries(DUEL);
    const snapshot = JSON.stringify(s);
    finish(s, ["you", "bot-1"]);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe("score text", () => {
  const names = { you: "You", "bot-1": "Harambe", "bot-2": "Glitter", "bot-3": "Punk" };
  test("two seats read as a score line; more seats as a list", () => {
    const duel = finish(createSeries(DUEL), ["you", "bot-1"]);
    expect(seriesScoreText(duel, names)).toBe("You 1 - 0 Harambe");
    const four = finish(createSeries(FOUR), ["bot-2", "you", "bot-1", "bot-3"]);
    expect(seriesScoreText(four, names)).toBe("You 0, Harambe 0, Glitter 1, Punk 0");
    expect(seriesScore(four, names)[2]).toEqual({ id: "bot-2", name: "Glitter", wins: 1 });
  });

  test("headlines: best of 3, leading, all square, won and lost", () => {
    let s = createSeries(DUEL);
    expect(seriesHeadline(s, "you", names)).toBe("Best of 3");
    s = finish(s, ["you", "bot-1"]);
    expect(seriesHeadline(s, "you", names)).toBe("You lead the series");
    s = finish(s, ["bot-1", "you"]);
    expect(seriesHeadline(s, "you", names)).toBe("All square");
    expect(seriesHeadline(finish(s, ["you", "bot-1"]), "you", names)).toBe("Series won!");
    expect(seriesHeadline(finish(s, ["bot-1", "you"]), "you", names)).toBe("Harambe takes the series");
    expect(seriesHeadline(finish(createSeries(DUEL), ["bot-1", "you"]), "you", names)).toBe("Harambe leads the series");
  });
});
