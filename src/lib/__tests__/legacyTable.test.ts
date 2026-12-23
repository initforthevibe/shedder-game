import { describe, expect, it } from "vitest";
import { urlWithoutTableParam } from "../legacyTable";

describe("urlWithoutTableParam", () => {
  it("returns null when there is no table parameter", () => {
    expect(urlWithoutTableParam("/play", "", "")).toBeNull();
    expect(urlWithoutTableParam("/play", "?code=ABC", "#x")).toBeNull();
  });
  it("drops table and keeps the rest in order, with the hash", () => {
    expect(urlWithoutTableParam("/room/1", "?table=felt", "")).toBe("/room/1");
    expect(urlWithoutTableParam("/room/1", "?a=1&table=old&b=2", "#h")).toBe("/room/1?a=1&b=2#h");
  });
  it("leaves parameters that merely start with table", () => {
    expect(urlWithoutTableParam("/x", "?tables=1&table=1", "")).toBe("/x?tables=1");
  });
});
