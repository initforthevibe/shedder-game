import { describe, expect, test } from "vitest";
import { makeState, seat, c } from "@/engine/__tests__/helpers";
import { shiftDeadlines } from "../practiceHold";

const base = () =>
  makeState({ seats: [seat("a", { hand: [c("KD")] }), seat("b", { hand: [c("KH")] })], pile: [c("4S")] });

describe("shiftDeadlines (practice resumes after a showdown)", () => {
  test("the turn clock, an interrupt window and a steal window all move back by the time held", () => {
    const s = { ...base(), turnDeadline: 10_000 };
    s.interrupt = { kind: "joker", deadline: 12_000, chain: [0] };
    s.steal = { kind: "counterEight", deadline: 11_000, actor: 0 };
    const out = shiftDeadlines(s, 4_700);
    expect(out.turnDeadline).toBe(14_700);
    expect(out.interrupt?.deadline).toBe(16_700);
    expect(out.steal?.deadline).toBe(15_700);
  });
  test("no deadline stays none; nothing changes for a zero hold; the input is untouched", () => {
    const s = { ...base(), turnDeadline: 0 };
    expect(shiftDeadlines(s, 4_700).turnDeadline).toBe(0);
    expect(shiftDeadlines(s, 0)).toBe(s);
    const t = { ...base(), turnDeadline: 10_000 };
    shiftDeadlines(t, 500);
    expect(t.turnDeadline).toBe(10_000);
  });
});
