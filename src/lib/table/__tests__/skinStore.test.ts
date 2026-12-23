import { describe, expect, it, vi } from "vitest";
import { createSkinStore, type SkinDeps } from "../skinStore";
import type { TableSkinId } from "../skins";

vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

function deps(over: Partial<SkinDeps> = {}): SkinDeps {
  return {
    session: vi.fn(async () => true),
    fetchSkin: vi.fn(async () => ({ skin: "throne" as const, owned: ["felt" as const, "throne" as const] })),
    putSkin: vi.fn(async () => true),
    ...over,
  };
}

describe("the table skin store", () => {
  it("makes no request when signed out and keeps the felt", async () => {
    const d = deps({ session: vi.fn(async () => false) });
    const s = createSkinStore(d);
    await s.load();
    expect(d.fetchSkin).not.toHaveBeenCalled();
    expect(s.get()).toMatchObject({ skin: "felt", signedIn: false, owned: null });
  });

  it("shows the account's skin once loaded, and loads once", async () => {
    const d = deps();
    const s = createSkinStore(d);
    await Promise.all([s.load(), s.load()]);
    expect(d.fetchSkin).toHaveBeenCalledTimes(1);
    expect(s.get()).toMatchObject({ skin: "throne", signedIn: true, owned: ["felt", "throne"] });
  });

  it("shows a pick at once and reverts it when the save fails", async () => {
    let resolve!: (ok: boolean) => void;
    const d = deps({ putSkin: vi.fn(() => new Promise<boolean>((r) => (resolve = r))) });
    const s = createSkinStore(d);
    await s.load();
    const done = s.pick("felt");
    expect(s.get().skin).toBe("felt");
    resolve(false);
    expect(await done).toBe(false);
    expect(s.get()).toMatchObject({ skin: "throne", failed: true });
  });

  it("reloads when the account changes (sign-out clears the old player's skin)", async () => {
    let signedIn = true;
    let fire!: () => void;
    const d = deps({ session: vi.fn(async () => signedIn), watch: (cb) => ((fire = cb), () => {}) });
    const s = createSkinStore(d);
    s.subscribe(() => {});
    await s.load();
    expect(s.get().skin).toBe("throne");
    signedIn = false;
    fire();
    await s.load();
    expect(s.get()).toMatchObject({ skin: "felt", signedIn: false, owned: null });
  });

  it("does not let a slow failed pick undo a newer successful one", async () => {
    const resolvers: ((ok: boolean) => void)[] = [];
    const d = deps({ putSkin: vi.fn(() => new Promise<boolean>((r) => resolvers.push(r))) });
    const s = createSkinStore(d);
    await s.load();
    const first = s.pick("felt");
    const second = s.pick("throne");
    resolvers[1](true);
    await second;
    resolvers[0](false);
    await first;
    expect(s.get()).toMatchObject({ skin: "throne", failed: false });
  });

  it("ignores a load that finishes after a pick", async () => {
    let finishFetch!: (v: { skin: TableSkinId; owned: TableSkinId[] } | null) => void;
    const d = deps({ fetchSkin: vi.fn(() => new Promise<{ skin: TableSkinId; owned: TableSkinId[] } | null>((r) => (finishFetch = r))) });
    const s = createSkinStore(d);
    const loading = s.load();
    await Promise.resolve();
    await Promise.resolve();
    await s.pick("felt");
    finishFetch({ skin: "throne", owned: ["felt", "throne"] });
    await loading;
    expect(s.get().skin).toBe("felt");
  });
});
