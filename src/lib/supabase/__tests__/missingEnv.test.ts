import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: () => {} }),
}));

const URL_KEY = "NEXT_PUBLIC_SUPABASE_URL";
const ANON_KEY = "NEXT_PUBLIC_SUPABASE_ANON_KEY";
const saved = { url: process.env[URL_KEY], anon: process.env[ANON_KEY] };

function setEnv(url: string | undefined, anon: string | undefined) {
  if (url === undefined) delete process.env[URL_KEY];
  else process.env[URL_KEY] = url;
  if (anon === undefined) delete process.env[ANON_KEY];
  else process.env[ANON_KEY] = anon;
}

beforeEach(async () => {
  vi.resetModules();
  const { resetSupabaseEnvWarning } = await import("../env");
  resetSupabaseEnvWarning();
});

afterEach(() => {
  setEnv(saved.url, saved.anon);
  vi.restoreAllMocks();
});

describe("readSupabaseEnv", () => {
  it("returns null when either value is missing or blank", async () => {
    const { readSupabaseEnv } = await import("../env");
    expect(readSupabaseEnv({})).toBeNull();
    expect(readSupabaseEnv({ [URL_KEY]: "https://x.supabase.co" })).toBeNull();
    expect(readSupabaseEnv({ [ANON_KEY]: "k" })).toBeNull();
    expect(readSupabaseEnv({ [URL_KEY]: "  ", [ANON_KEY]: "k" })).toBeNull();
  });

  it("returns both values when present", async () => {
    const { readSupabaseEnv } = await import("../env");
    expect(readSupabaseEnv({ [URL_KEY]: "https://x.supabase.co", [ANON_KEY]: "k" })).toEqual({
      url: "https://x.supabase.co",
      anonKey: "k",
    });
  });
});

describe("with the env missing", () => {
  beforeEach(() => setEnv(undefined, undefined));

  it("the session proxy passes through with one warning and sets no session", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { updateSession } = await import("../middleware");
    const res = await updateSession(new NextRequest("https://www.shithead.eu/play"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    await updateSession(new NextRequest("https://www.shithead.eu/account"));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("NEXT_PUBLIC_SUPABASE_URL");
  });

  it("the server client is signed out and cannot touch data", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { createClient } = await import("../server");
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    expect(data.user).toBeNull();
    const { data: s } = await supabase.auth.getSession();
    expect(s.session).toBeNull();
    expect(() => supabase.from("profiles")).toThrow(/Supabase env is missing/);
    expect(() => supabase.rpc("x")).toThrow(/Supabase env is missing/);
    const signIn = await supabase.auth.signInWithPassword({ email: "a@b.c", password: "x" });
    expect(signIn.error).toBeTruthy();
    expect(signIn.data.session).toBeNull();
  });

  it("the browser client is signed out with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { createClient } = await import("../client");
    const supabase = createClient();
    expect((await supabase.auth.getUser()).data.user).toBeNull();
    expect(() => supabase.channel("room:x")).toThrow(/Supabase env is missing/);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("one missing value is enough to fall back", async () => {
    setEnv("https://x.supabase.co", undefined);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { createClient } = await import("../server");
    const supabase = await createClient();
    expect((await supabase.auth.getUser()).data.user).toBeNull();
  });
});

describe("with the env present", () => {
  beforeEach(() => setEnv("https://example.supabase.co", "anon-key"));

  it("builds the real clients and never warns", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const server = await import("../server");
    const browser = await import("../client");
    const a = await server.createClient();
    const b = browser.createClient();
    // The real client has a query builder; the signed-out stub throws on it.
    expect(() => a.from("profiles")).not.toThrow();
    expect(() => b.from("profiles")).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });

  it("the proxy still refreshes the session (talks to Supabase)", async () => {
    const getClaims = vi.fn(async () => ({ data: null }));
    vi.doMock("@supabase/ssr", () => ({
      createServerClient: vi.fn(() => ({ auth: { getClaims } })),
    }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { updateSession } = await import("../middleware");
    await updateSession(new NextRequest("https://www.shithead.eu/play"));
    expect(getClaims).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
    vi.doUnmock("@supabase/ssr");
  });
});
