import { describe, expect, test } from "vitest";
import {
  WRONG_CARD_FETCH_TIMEOUT_MS,
  WRONG_CARD_URL,
  WRONG_CARD_WAIT_MS,
  nextWrongCardLoad,
  wrongCardChoice,
  type WrongCardEvent,
  type WrongCardLoad,
} from "../wrongCard";

describe("wrong card constants", () => {
  test("the file is a same-origin path and the wait is about 150 ms", () => {
    expect(WRONG_CARD_URL).toBe("/sounds/wrong-card.mp3");
    expect(WRONG_CARD_URL.startsWith("/")).toBe(true);
    expect(WRONG_CARD_URL.startsWith("//")).toBe(false);
    expect(WRONG_CARD_WAIT_MS).toBe(150);
    expect(WRONG_CARD_FETCH_TIMEOUT_MS).toBe(5000);
  });
});

describe("nextWrongCardLoad", () => {
  test("starts a fetch from idle and retries from failed", () => {
    expect(nextWrongCardLoad("idle", "start")).toBe("fetching");
    expect(nextWrongCardLoad("failed", "start")).toBe("fetching");
  });
  test("a second start while fetching, fetched or ready changes nothing", () => {
    expect(nextWrongCardLoad("fetching", "start")).toBe("fetching");
    expect(nextWrongCardLoad("fetched", "start")).toBe("fetched");
    expect(nextWrongCardLoad("ready", "start")).toBe("ready");
  });
  test("the happy path is fetching, fetched, ready", () => {
    let s: WrongCardLoad = "idle";
    for (const e of ["start", "fetched", "decoded"] as const) s = nextWrongCardLoad(s, e);
    expect(s).toBe("ready");
  });
  test("an error while fetching or decoding fails the load", () => {
    expect(nextWrongCardLoad("fetching", "error")).toBe("failed");
    expect(nextWrongCardLoad("fetched", "error")).toBe("failed");
  });
  test("a ready buffer stays ready whatever happens", () => {
    const events: WrongCardEvent[] = ["start", "fetched", "decoded", "error"];
    for (const e of events) expect(nextWrongCardLoad("ready", e)).toBe("ready");
  });
  test("events that make no sense change nothing", () => {
    expect(nextWrongCardLoad("idle", "fetched")).toBe("idle");
    expect(nextWrongCardLoad("idle", "decoded")).toBe("idle");
    expect(nextWrongCardLoad("idle", "error")).toBe("idle");
    expect(nextWrongCardLoad("fetching", "decoded")).toBe("fetching");
    expect(nextWrongCardLoad("failed", "fetched")).toBe("failed");
    expect(nextWrongCardLoad("failed", "decoded")).toBe("failed");
    expect(nextWrongCardLoad("failed", "error")).toBe("failed");
  });
});

describe("wrongCardChoice", () => {
  test("plays the file when the buffer is ready, waited out or not", () => {
    expect(wrongCardChoice("ready", false)).toBe("file");
    expect(wrongCardChoice("ready", true)).toBe("file");
  });
  test("falls back at once when the load failed", () => {
    expect(wrongCardChoice("failed", false)).toBe("trombone");
    expect(wrongCardChoice("failed", true)).toBe("trombone");
  });
  test("waits while the file is fetched or decoded, then falls back", () => {
    for (const s of ["fetching", "fetched"] as const) {
      expect(wrongCardChoice(s, false)).toBe("wait");
      expect(wrongCardChoice(s, true)).toBe("trombone");
    }
  });
  test("never started: waits for the first moments, then falls back", () => {
    expect(wrongCardChoice("idle", false)).toBe("wait");
    expect(wrongCardChoice("idle", true)).toBe("trombone");
  });
  test("every state and flag gives some answer", () => {
    const states: WrongCardLoad[] = ["idle", "fetching", "fetched", "ready", "failed"];
    for (const s of states) {
      for (const w of [false, true]) {
        expect(["file", "trombone", "wait"]).toContain(wrongCardChoice(s, w));
      }
    }
    // only a wait that has not run out may answer "wait"
    for (const s of states) expect(wrongCardChoice(s, true)).not.toBe("wait");
  });
});

describe("shared file loader", () => {
  test("the wrong-card names are the shared ones and the shithead file is a same-origin path", async () => {
    const shared = await import("../soundFile");
    const reveal = await import("../shitheadReveal");
    expect(nextWrongCardLoad).toBe(shared.nextSoundFileLoad);
    expect(wrongCardChoice).toBe(shared.soundFileChoice);
    expect(WRONG_CARD_WAIT_MS).toBe(shared.SOUND_FILE_WAIT_MS);
    expect(reveal.SHITHEAD_URL).toBe("/sounds/shithead.mp3");
    expect(reveal.SHITHEAD_URL.startsWith("/")).toBe(true);
    expect(reveal.SHITHEAD_URL.startsWith("//")).toBe(false);
    const party = await import("../partyBlower");
    expect(party.PARTY_BLOWER_URL).toBe("/sounds/party-blower.mp3");
  });
});
