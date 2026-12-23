import { describe, expect, it } from "vitest";
import {
  dealLabel,
  letterSlots,
  lettersFromResults,
  lettersLabel,
  lettersOf,
  parseSeriesField,
  seriesSnapshot,
  seriesStartedAfterEdit,
  seriesStartForDeal,
  spelled,
} from "../series";

const row = (profile_id: string | null, was_shithead: boolean) => ({ profile_id, was_shithead });

describe("lettersFromResults", () => {
  it("counts only shithead finishes, per player", () => {
    const letters = lettersFromResults([row("a", true), row("b", false), row("a", true), row("c", true), row("b", false)]);
    expect(letters).toEqual({ a: 2, c: 1 });
  });
  it("skips removed accounts and caps at four", () => {
    const rows = [row(null, true), ...Array.from({ length: 6 }, () => row("a", true))];
    expect(lettersFromResults(rows)).toEqual({ a: 4 });
  });
  it("is empty without results", () => {
    expect(lettersFromResults([])).toEqual({});
  });
});

describe("seriesSnapshot", () => {
  it("runs until somebody has four", () => {
    const three = seriesSnapshot([row("a", true), row("a", true), row("a", true), row("b", true)]);
    expect(three.over).toBe(false);
    expect(three.officialShitheadId).toBeNull();
    const four = seriesSnapshot([row("a", true), row("a", true), row("a", true), row("b", true), row("a", true)]);
    expect(four.over).toBe(true);
    expect(four.officialShitheadId).toBe("a");
  });
});

describe("letters display", () => {
  it("lights the earned slots", () => {
    expect(letterSlots(2)).toEqual([
      { letter: "S", lit: true },
      { letter: "H", lit: true },
      { letter: "I", lit: false },
      { letter: "T", lit: false },
    ]);
    expect(letterSlots(9).every((s) => s.lit)).toBe(true);
    expect(letterSlots(-1).some((s) => s.lit)).toBe(false);
  });
  it("spells what is earned", () => {
    expect(spelled(0)).toBe("");
    expect(spelled(3)).toBe("SHI");
    expect(spelled(4)).toBe("SHIT");
    expect(lettersLabel(2)).toBe("Spelled S H so far");
    expect(lettersLabel(0)).toBe("No letters yet");
  });
  it("reads a player's count from a snapshot", () => {
    const s = seriesSnapshot([row("a", true)]);
    expect(lettersOf(s, "a")).toBe(1);
    expect(lettersOf(s, "b")).toBe(0);
    expect(lettersOf(null, "a")).toBe(0);
  });
});

describe("series field and start", () => {
  const now = new Date("2026-11-18T10:00:00.000Z");
  it("parses the request field", () => {
    expect(parseSeriesField(undefined)).toEqual({ ok: true, series: undefined });
    expect(parseSeriesField(true)).toEqual({ ok: true, series: true });
    expect(parseSeriesField(false)).toEqual({ ok: true, series: false });
    expect(parseSeriesField("yes")).toEqual({ ok: false });
  });
  it("turns the series on, off or leaves it", () => {
    expect(seriesStartedAfterEdit(undefined, "x", now)).toBeUndefined();
    expect(seriesStartedAfterEdit(false, "x", now)).toBeNull();
    expect(seriesStartedAfterEdit(true, null, now)).toBe(now.toISOString());
    expect(seriesStartedAfterEdit(true, "2026-11-01T00:00:00.000Z", now)).toBe("2026-11-01T00:00:00.000Z");
  });
  it("restarts the series on a deal only when it is over", () => {
    expect(seriesStartForDeal(null, false, now)).toBeNull();
    expect(seriesStartForDeal("s", false, now)).toBe("s");
    expect(seriesStartForDeal("s", true, now)).toBe(now.toISOString());
  });
  it("labels the deal key", () => {
    expect(dealLabel(false)).toBe("Deal");
    expect(dealLabel(true)).toBe("Start a new series");
  });
});
