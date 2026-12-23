import { describe, expect, it } from "vitest";
import { appendRailChat, parseRailChat, railBadge, type RailChatMessage } from "@/lib/chat/railChat";
import { RAIL_CHAT_KEY, parseRailChatPref } from "@/lib/chat/railChatPref";
import { RAIL_REACTION_MS } from "../limits";
import { MAX_RAIL_REACTIONS, addRailReaction, expireRailReactions, type RailReaction } from "../reactions";
import { railNotice } from "../lobbyNotice";
import { sharedRailRoom } from "@/lib/moderation/rules";

const reaction = (id: string, at = 0): RailReaction => ({ id, senderId: "s", avatar: "frog", url: "/e.webp", at });

describe("rail reactions", () => {
  it("keeps the newest three and ignores a repeated message", () => {
    let list: RailReaction[] = [];
    for (const id of ["a", "b", "c", "d"]) list = addRailReaction(list, reaction(id));
    expect(list.map((r) => r.id)).toEqual(["b", "c", "d"]);
    expect(MAX_RAIL_REACTIONS).toBe(3);
    expect(addRailReaction(list, reaction("d")).map((r) => r.id)).toEqual(["b", "c", "d"]);
  });

  it("expires each one after RAIL_REACTION_MS (3 s)", () => {
    expect(RAIL_REACTION_MS).toBe(3000);
    const list = [reaction("old", 0), reaction("new", 2000)];
    expect(expireRailReactions(list, 2999).map((r) => r.id)).toEqual(["old", "new"]);
    expect(expireRailReactions(list, 3000).map((r) => r.id)).toEqual(["new"]);
    expect(expireRailReactions(list, 5000)).toEqual([]);
  });
});

describe("rail chat payloads", () => {
  const base = { id: "m1", senderId: "u1", name: "Mara", avatar: "frog", at: 5 };

  it("reads a text message and marks the players at the table", () => {
    expect(parseRailChat({ ...base, kind: "text", text: "go go", side: "rail" })).toMatchObject({ kind: "text", text: "go go", side: "rail", badge: undefined });
    expect(parseRailChat({ ...base, kind: "text", text: "gg", side: "table" })).toMatchObject({ side: "table", badge: "Player" });
    expect(railBadge("rail")).toBeUndefined();
  });

  it("defaults an unknown side to the rail and rejects anything malformed", () => {
    expect(parseRailChat({ ...base, kind: "text", text: "hi", side: "elsewhere" })?.side).toBe("rail");
    expect(parseRailChat(null)).toBeNull();
    expect(parseRailChat({ ...base, kind: "text", text: "   " })).toBeNull();
    expect(parseRailChat({ ...base, kind: "gif" })).toBeNull();
    expect(parseRailChat({ ...base, id: "" , kind: "text", text: "x" })).toBeNull();
    expect(parseRailChat({ ...base, kind: "emote", emote: "not-an-emote", variant: 0 })).toBeNull();
  });

  it("marks a guest (a server flag, never worked out from ids) and never a table player", () => {
    expect(parseRailChat({ ...base, kind: "text", text: "hi", side: "rail", guest: true })).toMatchObject({ badge: "Guest" });
    expect(parseRailChat({ ...base, kind: "emote", emote: "laughing", variant: 0, side: "rail", guest: true })).toMatchObject({ badge: "Guest" });
    expect(parseRailChat({ ...base, kind: "text", text: "hi", side: "rail", guest: "yes" })?.badge).toBeUndefined();
    expect(parseRailChat({ ...base, kind: "text", text: "hi", side: "table", guest: true })?.badge).toBe("Player");
    expect(railBadge("rail", true)).toBe("Guest");
    expect(railBadge("rail")).toBeUndefined();
  });

  it("accepts a real emote", () => {
    const m = parseRailChat({ ...base, kind: "emote", emote: "laughing", variant: 0 });
    expect(m).toMatchObject({ kind: "emote", emote: "laughing" });
  });

  it("keeps the last N and drops a message seen before", () => {
    const msg = (id: string) => ({ ...base, id, kind: "text", text: id, side: "rail" }) as RailChatMessage;
    let list: RailChatMessage[] = [];
    for (let i = 0; i < 5; i++) list = appendRailChat(list, msg(`m${i}`), 3) ?? list;
    expect(list.map((m) => m.id)).toEqual(["m2", "m3", "m4"]);
    expect(appendRailChat(list, msg("m4"), 3)).toBeNull();
  });
});

describe("the Rail tab preference", () => {
  it("is off unless exactly 'on', under shithead.railChat", () => {
    expect(RAIL_CHAT_KEY).toBe("shithead.railChat");
    expect(parseRailChatPref(null)).toBe(false);
    expect(parseRailChatPref("off")).toBe(false);
    expect(parseRailChatPref("true")).toBe(false);
    expect(parseRailChatPref("on")).toBe(true);
  });
});

describe("the lobby notice", () => {
  it("says who can watch, or that watching is off or impossible", () => {
    expect(railNotice("members")).toBe("Only league members can watch this table");
    expect(railNotice("signedIn")).toBe("League members and signed-in players can watch this table");
    expect(railNotice("blocked")).toBe("This table can't be watched: someone here isn't in the league");
    expect(railNotice("off")).toBe("Watching is off");
  });
});

describe("reporting a rail chat message", () => {
  it("keeps the room only when both players are members of the league", () => {
    expect(sharedRailRoom(["a", "b"], "a", "b")).toBe(true);
    expect(sharedRailRoom(["a"], "a", "b")).toBe(false);
    expect(sharedRailRoom([], "a", "b")).toBe(false);
    expect(sharedRailRoom(["a", "b"], "a", "a")).toBe(false);
  });
});
