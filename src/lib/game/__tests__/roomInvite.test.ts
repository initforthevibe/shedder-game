import { describe, expect, it } from "vitest";
import {
  ROOM_JOIN_ERRORS,
  isRoomId,
  roomInviteState,
  roomJoinErrorMessage,
} from "../roomInvite";
import { MAX_PLAYERS } from "../config";

const MAX = MAX_PLAYERS;
const lobby = (seatCount: number) => ({ status: "lobby", seatCount });

describe("roomInviteState", () => {
  it("keeps the not-found state when the room does not exist", () => {
    expect(roomInviteState({ room: null, maxPlayers: MAX })).toBe("not_found");
  });

  it("offers a seat in a lobby with a free seat", () => {
    expect(roomInviteState({ room: lobby(1), maxPlayers: MAX })).toBe("joinable");
    expect(roomInviteState({ room: lobby(3), maxPlayers: MAX })).toBe("joinable");
  });

  it("calls a lobby at or over the cap full", () => {
    expect(roomInviteState({ room: lobby(4), maxPlayers: MAX })).toBe("full");
    // Rooms made before the four-player cap may hold more.
    expect(roomInviteState({ room: lobby(6), maxPlayers: MAX })).toBe("full");
  });

  it("calls any non-lobby room started, even with a free seat", () => {
    for (const status of ["playing", "finished", "something-else"]) {
      expect(
        roomInviteState({ room: { status, seatCount: 2 }, maxPlayers: MAX }),
      ).toBe("started");
    }
  });

  it("prefers started over full for a full room in play", () => {
    expect(
      roomInviteState({ room: { status: "playing", seatCount: 4 }, maxPlayers: MAX }),
    ).toBe("started");
  });
});

describe("isRoomId", () => {
  it("accepts a UUID in either case", () => {
    expect(isRoomId("3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b")).toBe(true);
    expect(isRoomId("3F2B8C1E-9A4D-4E6F-8B2A-1C3D5E7F9A0B")).toBe(true);
  });
  it("rejects anything else", () => {
    expect(isRoomId("ABC123")).toBe(false);
    expect(isRoomId("")).toBe(false);
    expect(isRoomId("3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b ")).toBe(false);
    expect(isRoomId("3f2b8c1e9a4d4e6f8b2a1c3d5e7f9a0b")).toBe(false);
    expect(isRoomId(undefined)).toBe(false);
    expect(isRoomId(42)).toBe(false);
  });
});

describe("roomJoinErrorMessage", () => {
  it("maps each known code to its fixed message", () => {
    for (const code of Object.keys(ROOM_JOIN_ERRORS)) {
      expect(roomJoinErrorMessage(code)).toBe(ROOM_JOIN_ERRORS[code as keyof typeof ROOM_JOIN_ERRORS]);
    }
  });
  it("falls back to the generic message for unknown or crafted input", () => {
    expect(roomJoinErrorMessage("<script>")).toBe(ROOM_JOIN_ERRORS.join_failed);
    expect(roomJoinErrorMessage("toString")).toBe(ROOM_JOIN_ERRORS.join_failed);
    expect(roomJoinErrorMessage(undefined)).toBe(ROOM_JOIN_ERRORS.join_failed);
    expect(roomJoinErrorMessage(["room_full"])).toBe(ROOM_JOIN_ERRORS.join_failed);
  });
});
