import { describe, it, expect } from "vitest";
import { TOO_MANY_PLAYERS_MESSAGE } from "../config";
import {
  createRoomErrorMessage,
  joinByCodeErrorMessage,
  NETWORK_ERROR_MESSAGE,
  SERVER_ERROR_MESSAGE,
  startRoomErrorMessage,
} from "../playErrors";

describe("createRoomErrorMessage", () => {
  it("maps by status", () => {
    expect(createRoomErrorMessage(401)).toBe("Your session ended. Sign in again to start a table.");
    expect(createRoomErrorMessage(429)).toBe("You started a lot of tables just now. Slow down and try again in a minute.");
  });

  it("gives the server-failure copy for everything else, whatever the body says", () => {
    for (const status of [400, 404, 409, 422, 500, 502]) {
      expect(createRoomErrorMessage(status)).toBe(SERVER_ERROR_MESSAGE);
    }
    expect(createRoomErrorMessage(undefined)).toBe(SERVER_ERROR_MESSAGE);
  });
});

describe("joinByCodeErrorMessage", () => {
  it("maps by status", () => {
    expect(joinByCodeErrorMessage(401)).toBe("Your session ended. Sign in again to take a seat.");
    expect(joinByCodeErrorMessage(404)).toBe("No table has that code. Check it and try again.");
    expect(joinByCodeErrorMessage(429)).toBe("Too many tries. Slow down and try again in a minute.");
  });

  it("uses the server string on 409 only to tell full from started", () => {
    expect(joinByCodeErrorMessage(409, "room is full")).toBe("That table is full.");
    expect(joinByCodeErrorMessage(409, "room is not in lobby")).toBe("That game has already started.");
    expect(joinByCodeErrorMessage(409, "something else")).toBe("That table can't be joined right now.");
    expect(joinByCodeErrorMessage(409, undefined)).toBe("That table can't be joined right now.");
    expect(joinByCodeErrorMessage(409, { x: 1 })).toBe("That table can't be joined right now.");
  });

  it("ignores the string on other statuses", () => {
    expect(joinByCodeErrorMessage(404, "room is full")).toBe("No table has that code. Check it and try again.");
    expect(joinByCodeErrorMessage(500, "room is full")).toBe(SERVER_ERROR_MESSAGE);
    expect(joinByCodeErrorMessage(undefined)).toBe(SERVER_ERROR_MESSAGE);
  });
});

it("has fixed network and server lines", () => {
  expect(NETWORK_ERROR_MESSAGE).toBe("Network error. Check your connection and try again.");
  expect(SERVER_ERROR_MESSAGE).toBe("Something went wrong on our side. Try again in a moment.");
});

describe("startRoomErrorMessage", () => {
  it("maps by status", () => {
    expect(startRoomErrorMessage(401)).toBe("Your session ended. Sign in again to start the game.");
    expect(startRoomErrorMessage(403)).toBe("Only the host can start the game.");
    expect(startRoomErrorMessage(404)).toBe("This room no longer exists. Go back and start a new table.");
    expect(startRoomErrorMessage(500, "failed to create game record")).toBe(SERVER_ERROR_MESSAGE);
    expect(startRoomErrorMessage(undefined)).toBe(SERVER_ERROR_MESSAGE);
  });

  it("tells the 409 cases apart by the server string", () => {
    expect(startRoomErrorMessage(409, "need at least 2 players to start")).toBe("You need at least 2 players to start.");
    expect(startRoomErrorMessage(409, TOO_MANY_PLAYERS_MESSAGE)).toBe(TOO_MANY_PLAYERS_MESSAGE);
    expect(startRoomErrorMessage(409, "room is not in lobby")).toBe("The game has already started.");
  });

  it("never shows an unknown server text, such as an engine message", () => {
    const msg = startRoomErrorMessage(409, "createGame: invalid deck configuration");
    expect(msg).toBe("The game can't start right now. Check the table and try again.");
    expect(startRoomErrorMessage(409, undefined)).toBe(msg);
    expect(startRoomErrorMessage(409, { x: 1 })).toBe(msg);
  });
});
