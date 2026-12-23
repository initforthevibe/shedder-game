// Client action types whitelist and their expected param shapes.
// Client NEVER supplies `seat` or `at` — server injects both.
export type ClientAction =
  | { type: "swapCards"; handCardId: string; faceUpCardId: string }
  | { type: "lockSwap" }
  | { type: "playCards"; cardIds: string[] }
  | { type: "pickUpPile" }
  | { type: "blindFlip"; holeIndex: number }
  | { type: "nominate"; targetSeat: number }
  | { type: "counterJoker"; cardId: string }
  | { type: "acceptJoker" }
  | { type: "slap" }
  | { type: "stealFourKind"; cardIds: string[] }
  | { type: "counterEight"; cardIds: string[] }
  | { type: "stupidTaxSwap"; takeZone: "faceUp" | "hole"; takeIndex: number; giveZone: "hand" | "faceUp" | "hole"; giveIndex: number };

export function validateClientAction(body: Record<string, unknown>): ClientAction | null {
  const { type } = body;
  switch (type) {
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
