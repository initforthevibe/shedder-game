import { describe, expect, it } from "vitest";
import { ingestTarget, proxiedLocation, safeContentType, upstreamHeaders } from "../ingest";

describe("proxiedLocation", () => {
  const hosts = { ingest: "https://eu.i.posthog.com", assets: "https://eu-assets.i.posthog.com" };
  const base = "https://eu-assets.i.posthog.com/static/a.js";
  it("turns a PostHog address into the same-origin proxy path, query kept", () => {
    expect(proxiedLocation("https://eu-assets.i.posthog.com/static/b.js?v=1", base, hosts)).toBe("/ingest/static/b.js?v=1");
    expect(proxiedLocation("https://eu.i.posthog.com/e/", base, hosts)).toBe("/ingest/e/");
  });
  it("resolves a relative value against the upstream address", () => {
    expect(proxiedLocation("/static/c.js", base, hosts)).toBe("/ingest/static/c.js");
  });
  it("drops other hosts, empty and unparsable values", () => {
    expect(proxiedLocation("https://evil.example/x", base, hosts)).toBeNull();
    expect(proxiedLocation("https://eu.i.posthog.com.evil.example/x", base, hosts)).toBeNull();
    expect(proxiedLocation(null, base, hosts)).toBeNull();
    expect(proxiedLocation("http://[bad", base, hosts)).toBeNull();
  });
});

describe("upstreamHeaders", () => {
  it("drops cookie, authorization and every other header", () => {
    const out = upstreamHeaders(
      new Headers({
        cookie: "sb-access-token=secret; sb-refresh-token=secret2",
        authorization: "Bearer abc",
        "x-vercel-id": "x",
        referer: "https://www.shithead.eu/room/abc",
        origin: "https://www.shithead.eu",
        "content-type": "text/plain",
        "content-encoding": "gzip",
        accept: "*/*",
        "user-agent": "UA",
        "x-forwarded-for": "203.0.113.9, 10.0.0.1",
      }),
    );
    expect(Object.keys(out).sort()).toEqual(["accept", "content-encoding", "content-type", "user-agent", "x-forwarded-for"]);
    expect(out["x-forwarded-for"]).toBe("203.0.113.9");
    const flat = JSON.stringify(out).toLowerCase();
    expect(flat).not.toContain("secret");
    expect(flat).not.toContain("bearer");
  });
  it("falls back to x-real-ip and omits it when neither is present", () => {
    expect(upstreamHeaders(new Headers({ "x-real-ip": "198.51.100.4" }))["x-forwarded-for"]).toBe("198.51.100.4");
    expect(upstreamHeaders(new Headers({}))).toEqual({});
  });
  it("ignores a malformed forwarded address", () => {
    expect(upstreamHeaders(new Headers({ "x-forwarded-for": "not-an-address; drop table" }))["x-forwarded-for"]).toBeUndefined();
  });
});

describe("ingestTarget (allow-list)", () => {
  const hosts = { ingest: "https://eu.i.posthog.com", assets: "https://eu-assets.i.posthog.com" };
  const KEY = "phc_realkey123";
  const t = (method: string, path: string, search = "") => ingestTarget(method, path, search, hosts, KEY);

  it("allows event capture on the ingestion host, query kept", () => {
    expect(t("POST", "/ingest/e/", "?compression=gzip-js&ip=0&_=1")).toBe(
      "https://eu.i.posthog.com/e/?compression=gzip-js&ip=0&_=1",
    );
    expect(t("POST", "/ingest/e", "")).toBe("https://eu.i.posthog.com/e");
  });
  it("allows the endpoint remote config switches capture to (/i/v0/e/), POST only", () => {
    expect(t("POST", "/ingest/i/v0/e/", "?compression=gzip-js&ip=0&_=1")).toBe(
      "https://eu.i.posthog.com/i/v0/e/?compression=gzip-js&ip=0&_=1",
    );
    expect(t("GET", "/ingest/i/v0/e/")).toBeNull();
    expect(t("POST", "/ingest/i/v0/e/extra")).toBeNull();
    expect(t("POST", "/ingest/i/v0/s/")).toBeNull();
  });
  it("allows static scripts and the remote config for the configured token on the assets host", () => {
    expect(t("GET", "/ingest/static/1.449.2/exception-autocapture.js")).toBe(
      "https://eu-assets.i.posthog.com/static/1.449.2/exception-autocapture.js",
    );
    expect(t("GET", "/ingest/static/array.js", "?v=1.449.2")).toBe("https://eu-assets.i.posthog.com/static/array.js?v=1.449.2");
    expect(t("GET", `/ingest/array/${KEY}/config`)).toBe(`https://eu-assets.i.posthog.com/array/${KEY}/config`);
    expect(t("GET", `/ingest/array/${KEY}/config.js`)).toBe(`https://eu-assets.i.posthog.com/array/${KEY}/config.js`);
  });
  it("refuses another token under /array/", () => {
    expect(t("GET", "/ingest/array/phc_other/config.js")).toBeNull();
  });
  it("refuses the logs, metrics, flags, session-recording and every unlisted path", () => {
    for (const p of [
      "/ingest/i/v1/logs",
      "/ingest/i/v1/logs/",
      "/ingest/i/v1/metrics",
      "/ingest/flags/",
      "/ingest/s/",
      "/ingest/batch/",
      "/ingest/decide/",
      "/ingest/api/surveys/",
      "/ingest/static/evil.html",
      "/ingest/",
      "/ingest",
      "/other/e/",
    ]) {
      expect(t("POST", p), p).toBeNull();
      expect(t("GET", p), p).toBeNull();
    }
  });
  it("refuses the wrong method", () => {
    expect(t("GET", "/ingest/e/")).toBeNull();
    expect(t("POST", "/ingest/static/array.js")).toBeNull();
    expect(t("DELETE", "/ingest/e/")).toBeNull();
  });
  it("refuses traversal, encoded tricks and an @ in the path", () => {
    for (const p of [
      "/ingest/../e/",
      "/ingest/static/../../x.js",
      "/ingest/static/%2e%2e/x.js",
      "/ingest/static/%2E%2E/x.js",
      "/ingest/static%2F%2Fevil.js",
      "/ingest/%2F%2Fevil.com/e/",
      "/ingest//evil.com/e/",
      "/ingest/static/a@evil.com/x.js",
      "/ingest/e/%2e",
    ]) {
      expect(t("POST", p), p).toBeNull();
      expect(t("GET", p), p).toBeNull();
    }
  });
});

describe("safeContentType", () => {
  it("passes JSON, JavaScript and text/plain", () => {
    expect(safeContentType("application/json")).toBe("application/json");
    expect(safeContentType("application/javascript; charset=utf-8")).toBe("application/javascript; charset=utf-8");
    expect(safeContentType("text/javascript")).toBe("text/javascript");
    expect(safeContentType("text/plain")).toBe("text/plain");
  });
  it("turns anything else into octet-stream", () => {
    expect(safeContentType("text/html")).toBe("application/octet-stream");
    expect(safeContentType("image/svg+xml")).toBe("application/octet-stream");
    expect(safeContentType(null)).toBe("application/octet-stream");
  });
});
