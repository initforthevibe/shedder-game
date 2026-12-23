import { isPair, type Pick } from "./privateTricks";
import type { TrickMove } from "../journey/trickPlay";

function parseTrick(raw: unknown): TrickMove | null {
  if (!raw || typeof raw !== "object") return null;
  const { kind, index, first, second, ids, hand, up } = raw as Record<string, unknown>;
  const slot = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 3;
  switch (kind) {
    case "lucky": return { kind };
    case "peek":
    case "choose": return slot(index) ? { kind, index } : null;
    case "retry": return slot(first) && slot(second) && first !== second ? { kind, first, second } : null;
    case "mulligan": return Array.isArray(ids) && ids.length > 0 && ids.length <= 3 &&
      ids.every(id => typeof id === "string") && new Set(ids).size === ids.length ? { kind, ids } : null;
    case "swap": return typeof hand === "string" && typeof up === "string" ? { kind, hand, up } : null;
    default: return null;
  }
}

// Client action types whitelist and their expected param shapes.
// Client NEVER supplies `seat` or `at` — server injects both.
export type ClientAction =
  | { type: "equip"; pair: Pick }
  | { type: "trick"; move: TrickMove }
  | { type: "swapCards"; handCardId: string; faceUpCardId: string }
  | { type: "lockSwap" }
  | { type: "playCards"; cardIds: string[] }
  | { type: "pickUpPile" }
  | { type: "blindFlip"; holeIndex: number }
  | { type: "nominate"; targetSeat: number }
  | { type: "counterJoker"; cardId: string }
  | { type: "extraDraw" }
  | { type: "blockJoker" }
  | { type: "acceptJoker" }
  | { type: "slap" }
  | { type: "stealFourKind"; cardIds: string[] }
  | { type: "counterEight"; cardIds: string[] }
  | { type: "stupidTaxSwap"; takeZone: "faceUp" | "hole"; takeIndex: number; giveZone: "hand" | "faceUp" | "hole"; giveIndex: number };

export function validateClientAction(body: Record<string, unknown>): ClientAction | null {
  const { type } = body;
  switch (type) {
    case "equip": return isPair(body.pair) ? { type, pair: body.pair } : null;
    case "trick": {
      const move = parseTrick(body.move);
      return move ? { type, move } : null;
    }
    case "swapCards":
      if (typeof body.handCardId !== "string" || typeof body.faceUpCardId !== "string") return null;
      return { type: "swapCards", handCardId: body.handCardId, faceUpCardId: body.faceUpCardId };
    case "lockSwap":
      return { type: "lockSwap" };
    case "playCards":
      if (!Array.isArray(body.cardIds) || !body.cardIds.every((c) => typeof c === "string")) return null;
      return { type: "playCards", cardIds: body.cardIds as string[] };
    case "pickUpPile":
      return { type: "pickUpPile" };
    case "blindFlip":
      if (typeof body.holeIndex !== "number" || !Number.isInteger(body.holeIndex)) return null;
      return { type: "blindFlip", holeIndex: body.holeIndex };
    case "nominate":
      if (typeof body.targetSeat !== "number" || !Number.isInteger(body.targetSeat)) return null;
      return { type: "nominate", targetSeat: body.targetSeat };
    case "counterJoker":
      if (typeof body.cardId !== "string") return null;
      return { type: "counterJoker", cardId: body.cardId };
    case "extraDraw":
    case "blockJoker":
      return { type };
    case "acceptJoker":
      return { type: "acceptJoker" };
    case "slap":
      return { type: "slap" };
    case "stealFourKind":
      if (!Array.isArray(body.cardIds) || !body.cardIds.every((c) => typeof c === "string")) return null;
      return { type: "stealFourKind", cardIds: body.cardIds as string[] };
    case "counterEight":
      if (!Array.isArray(body.cardIds) || !body.cardIds.every((c) => typeof c === "string")) return null;
      return { type: "counterEight", cardIds: body.cardIds as string[] };
    case "stupidTaxSwap":
      if (body.takeZone !== "faceUp" && body.takeZone !== "hole") return null;
      if (body.giveZone !== "hand" && body.giveZone !== "faceUp" && body.giveZone !== "hole") return null;
      if (typeof body.takeIndex !== "number" || !Number.isInteger(body.takeIndex) || body.takeIndex < 0) return null;
      if (typeof body.giveIndex !== "number" || !Number.isInteger(body.giveIndex) || body.giveIndex < 0) return null;
      return { type: "stupidTaxSwap", takeZone: body.takeZone, takeIndex: body.takeIndex, giveZone: body.giveZone, giveIndex: body.giveIndex };
    default:
      return null;
  }
}
