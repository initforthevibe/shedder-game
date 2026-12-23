import { describe, expect, it } from "vitest";
import {
  REMOVED_PLAYER_AVATAR,
  REMOVED_PLAYER_NAME,
  isRemovedPlayer,
  playerAvatarOrDefault,
  playerNameOrRemoved,
} from "../removedPlayer";
import { nameFor, playerFor } from "@/components/table/parts-helpers";
import { standings } from "@/components/table/standings";

describe("removed player fallbacks", () => {
  it("shows a real name trimmed and falls back to Removed player", () => {
    expect(playerNameOrRemoved("  Mo ")).toBe("Mo");
    for (const gone of [null, undefined, "", "   "]) expect(playerNameOrRemoved(gone)).toBe(REMOVED_PLAYER_NAME);
    expect(REMOVED_PLAYER_NAME).toBe("Removed player");
  });

  it("keeps a stored avatar and falls back to the default one", () => {
    expect(playerAvatarOrDefault("gorilla")).toBe("gorilla");
    for (const gone of [null, undefined, ""]) expect(playerAvatarOrDefault(gone)).toBe(REMOVED_PLAYER_AVATAR);
  });

  it("knows a missing or nameless player is removed", () => {
    expect(isRemovedPlayer(undefined)).toBe(true);
    expect(isRemovedPlayer(null)).toBe(true);
    expect(isRemovedPlayer({ display_name: null })).toBe(true);
    expect(isRemovedPlayer({ display_name: "Mo" })).toBe(false);
  });

  it("names a seat whose player is gone on the table", () => {
    const players = [{ profile_id: "a", display_name: "Ann", avatar: "frog" }];
    expect(nameFor(playerFor(players, "a"))).toBe("Ann");
    expect(nameFor(playerFor(players, "gone"))).toBe("Removed player");
  });

  it("shows a removed player in the game-over rows without crashing", () => {
    const rows = standings(["gone", "a", "gone2"], [{ profile_id: "a", display_name: "Ann", avatar: "frog" }]);
    expect(rows.map((r) => r.name)).toEqual(["Removed player", "Ann", "Removed player"]);
    expect(rows[0].avatar).toBe(REMOVED_PLAYER_AVATAR);
    expect(rows[1].avatar).toBe("frog");
    expect(rows[2].isShithead).toBe(true);
  });
});
