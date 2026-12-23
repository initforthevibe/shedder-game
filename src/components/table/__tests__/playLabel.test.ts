import { expect, test } from "vitest";
import type { Card } from "@/engine/types";
import { playLabel } from "../playLabel";

const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit });

test("empty", () => expect(playLabel([])).toBe("Play"));
test("one card", () => expect(playLabel([c("1", "9", "D")])).toBe("Play 9♦"));
test("several of one rank", () => expect(playLabel([c("1", "7", "S"), c("2", "7", "H"), c("3", "7", "C")])).toBe("Play 7 ×3"));
test("joker", () => expect(playLabel([c("j", "JOKER", "X")])).toBe("Play Joker"));
test("two jokers", () => expect(playLabel([c("j", "JOKER", "X"), c("k", "JOKER", "X")])).toBe("Play Joker ×2"));
