import { describe, expect, test } from "vitest";
import { parseActivityBody } from "../mode";

describe("parseActivityBody", () => {
  test("accepts exactly a known mode", () => {
    expect(parseActivityBody({ mode: "practice" })).toEqual({ mode: "practice" });
    expect(parseActivityBody({ mode: "journey" })).toEqual({ mode: "journey" });
  });
  test("refuses anything else, so no game detail can ride along", () => {
    expect(parseActivityBody({ mode: "live" })).toBeNull();
    expect(parseActivityBody({ mode: "practice", place: 1 })).toBeNull();
    expect(parseActivityBody({ mode: "practice", ruleset: "sa" })).toBeNull();
    expect(parseActivityBody({})).toBeNull();
    expect(parseActivityBody(null)).toBeNull();
    expect(parseActivityBody("practice")).toBeNull();
    expect(parseActivityBody(["practice"])).toBeNull();
  });
});
