import { describe, expect, it } from "vitest";
import { playerViewTopic, railChatTopic, railTopic } from "../topics";

const ROOM = "11111111-1111-4111-8111-111111111111";
const ME = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("railTopic and railChatTopic", () => {
  it("are room:<room>:rail and room:<room>:railchat, distinct from every player topic", () => {
    expect(railTopic(ROOM)).toBe(`room:${ROOM}:rail`);
    expect(railChatTopic(ROOM)).toBe(`room:${ROOM}:railchat`);
    expect(railTopic(ROOM)).not.toBe(`room:${ROOM}:chat`);
    expect(railChatTopic(ROOM)).not.toBe(`room:${ROOM}:chat`);
  });
  it("are null for anything that is not a canonical lower-case uuid", () => {
    for (const bad of ["", "x", ME.toUpperCase(), `${ROOM}:chat`, `${ROOM} `, "a:b"]) {
      expect(railTopic(bad)).toBeNull();
      expect(railChatTopic(bad)).toBeNull();
    }
  });
});

describe("playerViewTopic", () => {
  it("is room:<room>:u:<profile>", () => {
    expect(playerViewTopic(ROOM, ME)).toBe(`room:${ROOM}:u:${ME}`);
  });
  it("is null for anything that is not a canonical lower-case uuid", () => {
    for (const bad of ["", "x", ME.toUpperCase(), `${ME}:chat`, `${ME} `, "a:b"]) {
      expect(playerViewTopic(ROOM, bad)).toBeNull();
      expect(playerViewTopic(bad, ME)).toBeNull();
    }
  });
});
