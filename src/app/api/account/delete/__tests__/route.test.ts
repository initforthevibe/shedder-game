import { beforeEach, describe, expect, it, vi } from "vitest";

const state = {
  user: { id: "u1" } as { id: string } | null,
  allowed: true,
  rpcError: null as { code: string } | null,
  authError: null as { status?: number; code?: string } | null,
};
const rpc = vi.fn(async () => ({ error: state.rpcError }));
const deleteUser = vi.fn(async () => ({ error: state.authError }));
const signOut = vi.fn(async () => ({}));
// Uploaded pictures (DEV-449): both buckets hold one file for this user.
const storage = { listError: null as { name: string } | null };
const remove = vi.fn(async () => ({ error: null }));
const storageFrom = vi.fn(() => ({
  list: async () => ({ data: [{ name: "t.webp" }], error: storage.listError }),
  remove,
}));

vi.mock("@/lib/game/api", () => ({
  requireUser: async () => state.user,
  rateLimit: async () => state.allowed,
  jsonError: (status: number, error: string) => Response.json({ error }, { status }),
  createServiceClient: () => ({ rpc, auth: { admin: { deleteUser } }, storage: { from: storageFrom } }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signOut } }) }));

import { POST } from "../route";

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://www.shithead.eu/api/account/delete", {
    method: "POST",
    headers: { "content-type": "application/json", host: "www.shithead.eu", ...headers },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  state.user = { id: "u1" };
  state.allowed = true;
  state.rpcError = null;
  state.authError = null;
  storage.listError = null;
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/account/delete", () => {
  it("401 when signed out, deletes nothing", async () => {
    state.user = null;
    expect((await POST(req({ confirm: true }))).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("403 for a cross-site request", async () => {
    const res = await POST(req({ confirm: true }, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("429 when rate limited", async () => {
    state.allowed = false;
    expect((await POST(req({ confirm: true }))).status).toBe(429);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("400 unless the body is exactly confirm: true", async () => {
    for (const body of [{}, { confirm: "true" }, { confirm: 1 }, null]) {
      expect((await POST(req(body))).status).toBe(400);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("cleans up, deletes the auth user, then signs out", async () => {
    const res = await POST(req({ confirm: true }, { origin: "https://www.shithead.eu" }));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("delete_account", { p_user: "u1" });
    expect(deleteUser).toHaveBeenCalledWith("u1");
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("removes the uploaded pictures from both buckets before the cleanup", async () => {
    await POST(req({ confirm: true }));
    expect(storageFrom).toHaveBeenCalledWith("avatar-pending");
    expect(storageFrom).toHaveBeenCalledWith("avatar-approved");
    expect(remove).toHaveBeenCalledWith(["u1/t.webp"]);
  });

  it("fails closed when the uploaded pictures cannot be removed: nothing is deleted", async () => {
    storage.listError = { name: "StorageApiError" };
    const res = await POST(req({ confirm: true }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "delete_failed" });
    expect(rpc).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("when the cleanup fails nothing else runs and the error is a fixed code", async () => {
    state.rpcError = { code: "XX000" };
    const res = await POST(req({ confirm: true }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "delete_failed" });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("when the auth deletion fails after the cleanup it says so, and keeps the session", async () => {
    state.authError = { status: 500 };
    const res = await POST(req({ confirm: true }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "delete_incomplete" });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("treats an already deleted auth user as success (retry)", async () => {
    state.authError = { status: 404, code: "user_not_found" };
    expect((await POST(req({ confirm: true }))).status).toBe(200);
  });
});
