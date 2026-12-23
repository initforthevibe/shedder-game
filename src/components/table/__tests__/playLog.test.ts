import { describe, expect, it, vi } from "vitest";
import { PLAY_LOG_MAX, createPlayLog, startsNewGame } from "../chat/playLog";

describe("createPlayLog", () => {
  it("appends lines with running ids and the given time", () => {
    const log = createPlayLog();
    log.append([{ text: "You played 7" }, { text: "Ana ate the pile", accent: "#f00" }], 100);
    log.append([{ text: "Bo played 9" }], 200);
    expect(log.get()).toEqual([
      { id: 0, text: "You played 7", accent: undefined, at: 100 },
      { id: 1, text: "Ana ate the pile", accent: "#f00", at: 100 },
      { id: 2, text: "Bo played 9", accent: undefined, at: 200 },
    ]);
  });

  it("keeps only the newest lines", () => {
    const log = createPlayLog();
    log.append(Array.from({ length: PLAY_LOG_MAX + 5 }, (_, i) => ({ text: `l${i}` })), 1);
    const lines = log.get();
    expect(lines).toHaveLength(PLAY_LOG_MAX);
    expect(lines[0].text).toBe("l5");
  });

  it("resets the lines and restarts the ids", () => {
    const log = createPlayLog();
    log.append([{ text: "a" }], 1);
    log.reset();
    expect(log.get()).toEqual([]);
    log.append([{ text: "b" }], 2);
    expect(log.get()[0].id).toBe(0);
  });

  it("notifies subscribers on a change and not on an empty append", () => {
    const log = createPlayLog();
    const listener = vi.fn();
    const off = log.subscribe(listener);
    log.append([], 1);
    expect(listener).not.toHaveBeenCalled();
    log.append([{ text: "a" }], 1);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    log.append([{ text: "b" }], 2);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("startsNewGame", () => {
  it("is true for a batch that deals a game and false otherwise", () => {
    expect(startsNewGame([{ type: "PLAYED" }, { type: "GAME_STARTED" }])).toBe(true);
    expect(startsNewGame([{ type: "PLAYED" }])).toBe(false);
    expect(startsNewGame([])).toBe(false);
  });
});
