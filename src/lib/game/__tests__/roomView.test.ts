import { describe, expect, it } from "vitest";
import { roomView } from "../roomView";

describe("roomView", () => {
  it("shows the lobby before any game", () => {
    expect(roomView({ gameId: null, lobbyGameId: null })).toBe("lobby");
  });

  it("shows the game, with its game-over screen, until Back to lobby is pressed", () => {
    expect(roomView({ gameId: "g1", lobbyGameId: null })).toBe("game");
  });

  it("shows the lobby after Back to lobby on that game", () => {
    expect(roomView({ gameId: "g1", lobbyGameId: "g1" })).toBe("lobby");
  });

  it("opens a newly dealt game on the table, never in the lobby (host start or Run it back)", () => {
    expect(roomView({ gameId: "g2", lobbyGameId: "g1" })).toBe("game");
  });

  it("a guest still on game over follows the new game too", () => {
    expect(roomView({ gameId: "g2", lobbyGameId: null })).toBe("game");
  });

  it("going back from the second game works the same", () => {
    expect(roomView({ gameId: "g2", lobbyGameId: "g2" })).toBe("lobby");
  });
});
