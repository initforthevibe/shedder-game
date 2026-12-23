import { describe, expect, it } from "vitest";
import { UNIVERSAL_LINK_PATHS, aasaResponse, buildAasa } from "../aasa";

describe("buildAasa", () => {
  it("lists no app without both ids", () => {
    const empty = { applinks: { details: [] } };
    expect(buildAasa({})).toEqual(empty);
    expect(buildAasa({ teamId: "TEAM123456" })).toEqual(empty);
    expect(buildAasa({ bundleId: "eu.shithead.shedder" })).toEqual(empty);
    expect(buildAasa({ teamId: "", bundleId: "" })).toEqual(empty);
    expect(buildAasa({ teamId: null, bundleId: undefined })).toEqual(empty);
  });
  it("treats a malformed id as missing", () => {
    expect(buildAasa({ teamId: "short", bundleId: "eu.shithead.shedder" }).applinks.details).toEqual([]);
    expect(buildAasa({ teamId: "TEAM123456", bundleId: "bad id!" }).applinks.details).toEqual([]);
    expect(buildAasa({ teamId: "TEAM123456", bundleId: "-x" }).applinks.details).toEqual([]);
  });
  it("lists the app, its paths and the passkey entry with both ids", () => {
    const a = buildAasa({ teamId: "TEAM123456", bundleId: "eu.shithead.shedder" });
    expect(a.applinks.details).toEqual([
      {
        appIDs: ["TEAM123456.eu.shithead.shedder"],
        components: [{ "/": "/room/*" }, { "/": "/leagues/*" }, { "/": "/journey" }, { "/": "/join" }, { "/": "/login" }],
      },
    ]);
    expect(a.webcredentials).toEqual({ apps: ["TEAM123456.eu.shithead.shedder"] });
  });
  it("trims the ids", () => {
    expect(buildAasa({ teamId: " TEAM123456 ", bundleId: " eu.shithead.shedder\n" }).webcredentials?.apps).toEqual([
      "TEAM123456.eu.shithead.shedder",
    ]);
  });
  it("never opens the auth callbacks or the api", () => {
    for (const p of UNIVERSAL_LINK_PATHS) {
      expect(p.startsWith("/auth")).toBe(false);
      expect(p.startsWith("/api")).toBe(false);
    }
  });
});

describe("aasaResponse", () => {
  it("is 200 JSON with no redirect", async () => {
    const res = aasaResponse({});
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("location")).toBeNull();
    expect(await res.json()).toEqual({ applinks: { details: [] } });
  });
});
