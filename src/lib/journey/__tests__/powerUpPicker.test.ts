import { describe, expect, test } from "vitest";
import { levelById } from "../levels";
import { broughtFrom, NO_POWER_UPS_LINE, pickedFor, pickerFor } from "../powerUpPicker";

const all = { blockers: 1, draws: 2, startJokers: 1 };
const none = { blockers: 0, draws: 0, startJokers: 0 };

describe("pickerFor", () => {
  test("nothing owned shows nothing, even at level 5 star 3", () => {
    expect(pickerFor(levelById(5)!, 1, none)).toEqual({ state: "none" });
    expect(pickerFor(levelById(5)!, 3, none)).toEqual({ state: "none" });
  });

  test("a toggle per owned power-up with its name and count", () => {
    const boosted = pickerFor(levelById(5)!, 1, all);
    expect(boosted.state === "row" && boosted.options.map(o => o.kind)).toEqual(["blockers", "draws"]);
    const v = pickerFor(levelById(5)!, 2, all);
    expect(v.state === "row" && v.options.map((o) => o.label)).toEqual(["Joker Blocker ×1", "Extra Draw ×2", "Starting Joker"]);
  });

  test("only owned kinds appear", () => {
    const v = pickerFor(levelById(5)!, 1, { ...none, draws: 2 });
    expect(v.state === "row" && v.options.map((o) => o.kind)).toEqual(["draws"]);
  });

  test("level 5 star 3 shows the line instead of the row", () => {
    expect(pickerFor(levelById(5)!, 3, all)).toEqual({ state: "blocked", line: NO_POWER_UPS_LINE });
  });

  test("no Starting Joker where the deck has no jokers", () => {
    const v = pickerFor(levelById(1)!, 1, all);
    expect(v.state === "row" && v.options.map((o) => o.kind)).toEqual(["blockers", "draws"]);
    expect(pickerFor(levelById(1)!, 1, { ...none, startJokers: 1 })).toEqual({ state: "none" });
  });
});

describe("broughtFrom", () => {
  test("a toggle brings the whole owned count", () => {
    expect(broughtFrom(all, new Set(["draws", "startJokers"]))).toEqual({ blockers: 0, draws: 2, startJokers: 1 });
    expect(broughtFrom(all, new Set())).toEqual(none);
  });
});

describe("pickedFor (switching star clears the toggles)", () => {
  test("the same key keeps the picked toggles; another key starts all off, and coming back is still all off", () => {
    const picked = { key: "4-1", on: new Set<"blockers">(["blockers"]) };
    expect(pickedFor(picked, "4-1")).toBe(picked);
    const other = pickedFor(picked, "4-2");
    expect(other.key).toBe("4-2");
    expect(other.on.size).toBe(0);
    expect(pickedFor(other, "4-1").on.size).toBe(0);
  });
});
