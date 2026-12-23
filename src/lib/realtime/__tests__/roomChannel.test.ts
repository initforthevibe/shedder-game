import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (message: { payload?: unknown }) => void;

// One shared fake client, like the real browser singleton: the same topic yields the same channel.
const fake = vi.hoisted(() => {
  const state = {
    channels: new Map<string, FakeChannel>(),
    created: 0,
    all: [] as FakeChannel[],
    removed: [] as string[],
    /** When set, removeChannel stays pending until this is called (models the leave handshake). */
    holdRemovals: false,
    releaseRemovals: [] as Array<() => void>,
    /** When set, setAuth stays pending until released. */
    authGate: null as Promise<void> | null,
  };
  class FakeChannel {
    handlers = new Map<string, Handler>();
    statusCb: ((s: string) => void) | null = null;
    subscribeCalls = 0;
    constructor(public topic: string) {}
    on(_type: string, filter: { event: string }, cb: Handler) {
      this.handlers.set(filter.event, cb);
      return this;
    }
    subscribe(cb: (s: string) => void) {
      this.subscribeCalls++;
      this.statusCb = cb;
      return this;
    }
  }
  const client = {
    channel(topic: string) {
      let ch = state.channels.get(topic);
      if (!ch) {
        ch = new FakeChannel(topic);
        state.channels.set(topic, ch);
        state.all.push(ch);
        state.created++;
      }
      return ch;
    },
    // Like supabase-js: the channel stays findable by topic until the removal promise settles.
    removeChannel(ch: FakeChannel) {
      state.removed.push(ch.topic);
      const finish = () => {
        if (state.channels.get(ch.topic) === ch) state.channels.delete(ch.topic);
        return "ok";
      };
      if (state.holdRemovals) {
        return new Promise<string>((resolve) => {
          state.releaseRemovals.push(() => resolve(finish()));
        });
      }
      return Promise.resolve().then(finish);
    },
    realtime: { setAuth: () => state.authGate ?? Promise.resolve() },
  };
  return { state, client };
});

vi.mock("@/lib/supabase/client", () => ({ createClient: () => fake.client }));

import { subscribeRail, subscribeRailChat, subscribeRoom, subscribeRoomChat } from "../roomChannel";

const flush = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

beforeEach(() => {
  vi.useFakeTimers();
  fake.state.channels.clear();
  fake.state.created = 0;
  fake.state.all.length = 0;
  fake.state.removed.length = 0;
  fake.state.holdRemovals = false;
  fake.state.releaseRemovals.length = 0;
  fake.state.authGate = null;
});
afterEach(() => vi.useRealTimers());

describe("subscribeRoom", () => {
  it("uses one channel and one subscribe for several listeners, and delivers to all", async () => {
    const a = { onUpdate: vi.fn(), onLobby: vi.fn(), onSubscribed: vi.fn() };
    const b = { onUpdate: vi.fn() };
    const offA = subscribeRoom("r1", a);
    const offB = subscribeRoom("r1", b);
    await flush();
    const ch = fake.state.channels.get("room:r1")!;
    expect(fake.state.created).toBe(1);
    expect(ch.subscribeCalls).toBe(1);

    ch.handlers.get("update")!({ payload: { gameId: "g1" } });
    ch.handlers.get("lobby")!({});
    ch.statusCb!("SUBSCRIBED");
    expect(a.onUpdate).toHaveBeenCalledWith({ gameId: "g1" });
    expect(b.onUpdate).toHaveBeenCalledWith({ gameId: "g1" });
    expect(a.onLobby).toHaveBeenCalledTimes(1);
    expect(a.onSubscribed).toHaveBeenCalledTimes(1);

    offA();
    offB();
  });

  it("does not remove the channel while another listener is still subscribed", async () => {
    const lobby = { onUpdate: vi.fn() };
    const game = { onUpdate: vi.fn() };
    const offLobby = subscribeRoom("r2", lobby);
    const offGame1 = subscribeRoom("r2", game);
    await flush();
    offGame1(); // game over, new gameId: the game hook re-subscribes
    const offGame2 = subscribeRoom("r2", game);
    await flush();
    expect(fake.state.removed).toEqual([]);
    fake.state.channels.get("room:r2")!.handlers.get("update")!({ payload: { gameId: "g2" } });
    expect(lobby.onUpdate).toHaveBeenCalledWith({ gameId: "g2" });
    offGame2();
    offLobby();
    await flush();
    expect(fake.state.removed).toEqual(["room:r2"]);
  });

  it("removes the channel exactly once when the last listener leaves, even if unsubscribe is called twice", async () => {
    const off = subscribeRoom("r3", { onUpdate: vi.fn() });
    await flush();
    off();
    off();
    await flush();
    expect(fake.state.removed).toEqual(["room:r3"]);
  });

  it("keeps the channel across an unmount and immediate remount", async () => {
    const off = subscribeRoom("r4", {});
    await flush();
    off();
    const off2 = subscribeRoom("r4", {});
    await flush();
    expect(fake.state.removed).toEqual([]);
    expect(fake.state.created).toBe(1);
    off2();
  });

  it("released before auth resolves: removed, and subscribe is never called", async () => {
    let openGate!: () => void;
    fake.state.authGate = new Promise<void>((resolve) => (openGate = resolve));
    const off = subscribeRoom("r5", {});
    await flush();
    off();
    await flush(); // grace tick passes, channel torn down while auth is pending
    openGate();
    await flush();
    expect(fake.state.removed).toEqual(["room:r5"]);
    expect(fake.state.created).toBe(1);
    expect(fake.state.all.map((c) => c.subscribeCalls)).toEqual([0]);
  });

  it("calls onSubscribed on join and on every rejoin, not for a listener that joins later", async () => {
    const first = { onSubscribed: vi.fn() };
    const off = subscribeRoom("r6", first);
    await flush();
    const ch = fake.state.channels.get("room:r6")!;
    ch.statusCb!("SUBSCRIBED");
    ch.statusCb!("CLOSED");
    ch.statusCb!("SUBSCRIBED"); // reconnect
    expect(first.onSubscribed).toHaveBeenCalledTimes(2);
    const late = { onSubscribed: vi.fn() };
    const offLate = subscribeRoom("r6", late);
    await flush();
    expect(late.onSubscribed).not.toHaveBeenCalled();
    ch.statusCb!("SUBSCRIBED");
    expect(late.onSubscribed).toHaveBeenCalledTimes(1);
    off();
    offLate();
  });

  it("a throwing listener does not starve the others", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = {
      onUpdate: vi.fn(() => {
        throw new Error("boom");
      }),
      onLobby: vi.fn(() => {
        throw new Error("boom");
      }),
      onSubscribed: vi.fn(() => {
        throw new Error("boom");
      }),
    };
    const good = { onUpdate: vi.fn(), onLobby: vi.fn(), onSubscribed: vi.fn() };
    const offBad = subscribeRoom("r7", bad);
    const offGood = subscribeRoom("r7", good);
    await flush();
    const ch = fake.state.channels.get("room:r7")!;
    ch.handlers.get("update")!({ payload: { gameId: "g" } });
    ch.handlers.get("lobby")!({});
    ch.statusCb!("SUBSCRIBED");
    expect(bad.onUpdate).toHaveBeenCalledTimes(1);
    expect(good.onUpdate).toHaveBeenCalledWith({ gameId: "g" });
    expect(good.onLobby).toHaveBeenCalledTimes(1);
    expect(good.onSubscribed).toHaveBeenCalledTimes(1);
    expect(errors).toHaveBeenCalledTimes(3);
    errors.mockRestore();
    offBad();
    offGood();
  });

  describe("re-opening a room whose channel is still being removed", () => {
    it("waits for the removal, then creates and subscribes a fresh channel", async () => {
      fake.state.holdRemovals = true;
      const off = subscribeRoom("r8", {});
      await flush();
      const dying = fake.state.channels.get("room:r8")!;
      off();
      await flush(); // removal starts, stays pending: the library would still return `dying`
      expect(fake.state.removed).toEqual(["room:r8"]);
      expect(fake.state.channels.get("room:r8")).toBe(dying);

      const listener = { onUpdate: vi.fn(), onSubscribed: vi.fn() };
      const off2 = subscribeRoom("r8", listener);
      await flush();
      // Nothing was bound to or subscribed on the dying channel.
      expect(dying.subscribeCalls).toBe(1);
      expect(dying.handlers.size).toBe(2);
      expect(fake.state.created).toBe(1);

      fake.state.releaseRemovals.forEach((r) => r());
      await flush();
      const fresh = fake.state.channels.get("room:r8")!;
      expect(fresh).not.toBe(dying);
      expect(fake.state.created).toBe(2);
      expect(fresh.subscribeCalls).toBe(1);
      fresh.handlers.get("update")!({ payload: { gameId: "g9" } });
      fresh.statusCb!("SUBSCRIBED");
      expect(listener.onUpdate).toHaveBeenCalledWith({ gameId: "g9" });
      expect(listener.onSubscribed).toHaveBeenCalledTimes(1);
      off2();
      await flush();
      expect(fake.state.removed).toEqual(["room:r8", "room:r8"]);
    });

    it("creates no channel when the new subscriber leaves during the wait", async () => {
      fake.state.holdRemovals = true;
      const off = subscribeRoom("r9", {});
      await flush();
      off();
      await flush();
      const off2 = subscribeRoom("r9", {});
      await flush();
      off2(); // released while the old channel is still being removed
      await flush();
      fake.state.releaseRemovals.forEach((r) => r());
      await flush();
      expect(fake.state.created).toBe(1);
      expect(fake.state.removed).toEqual(["room:r9"]);
      expect(fake.state.channels.size).toBe(0);
    });
  });
});

describe("subscribeRoomChat", () => {
  it("uses its own topic, delivers chat payloads and every status", async () => {
    const l = { onChat: vi.fn(), onStatus: vi.fn() };
    const offRoom = subscribeRoom("c1", {});
    const off = subscribeRoomChat("c1", l);
    await flush();
    expect([...fake.state.channels.keys()].sort()).toEqual(["room:c1", "room:c1:chat"]);
    const ch = fake.state.channels.get("room:c1:chat")!;
    ch.handlers.get("chat")!({ payload: { id: "m1", kind: "text" } });
    ch.statusCb!("SUBSCRIBED");
    ch.statusCb!("CLOSED");
    expect(l.onChat).toHaveBeenCalledWith({ id: "m1", kind: "text" });
    expect(l.onStatus.mock.calls.map((c) => c[0])).toEqual(["SUBSCRIBED", "CLOSED"]);
    off();
    offRoom();
  });

  it("lobby hands over to the table in the same tick: one channel, the table hears chat and gets the live status", async () => {
    const lobby = { onChat: vi.fn(), onStatus: vi.fn() };
    const offLobby = subscribeRoomChat("c2", lobby);
    await flush();
    const ch = fake.state.channels.get("room:c2:chat")!;
    ch.statusCb!("SUBSCRIBED");

    // React runs the lobby's cleanup, then the table's effect, in one commit.
    offLobby();
    const table = { onChat: vi.fn(), onStatus: vi.fn() };
    const offTable = subscribeRoomChat("c2", table);
    await flush();

    expect(fake.state.removed).toEqual([]);
    expect(fake.state.created).toBe(1);
    expect(table.onStatus).toHaveBeenCalledWith("SUBSCRIBED"); // replayed: ready becomes true
    ch.handlers.get("chat")!({ payload: { id: "m2" } });
    expect(table.onChat).toHaveBeenCalledWith({ id: "m2" });
    expect(lobby.onChat).not.toHaveBeenCalled();
    offTable();
  });

  it("table subscribing while the lobby's chat channel is still leaving gets a fresh, live channel", async () => {
    fake.state.holdRemovals = true;
    const offLobby = subscribeRoomChat("c3", {});
    await flush();
    const dying = fake.state.channels.get("room:c3:chat")!;
    offLobby();
    await flush(); // grace tick over: removal in flight
    const table = { onChat: vi.fn(), onStatus: vi.fn() };
    const offTable = subscribeRoomChat("c3", table);
    await flush();
    fake.state.releaseRemovals.forEach((r) => r());
    await flush();
    const fresh = fake.state.channels.get("room:c3:chat")!;
    expect(fresh).not.toBe(dying);
    expect(fresh.subscribeCalls).toBe(1);
    fresh.statusCb!("SUBSCRIBED");
    fresh.handlers.get("chat")!({ payload: { id: "m3" } });
    expect(table.onStatus).toHaveBeenCalledWith("SUBSCRIBED");
    expect(table.onChat).toHaveBeenCalledWith({ id: "m3" });
    offTable();
  });
});

const RAIL_ROOM = "11111111-1111-4111-8111-111111111111";

describe("subscribeRail and subscribeRailChat", () => {
  it("the rail view and the rail chat each use their own topic, never the players' topics", async () => {
    const rail = { onView: vi.fn(), onStatus: vi.fn() };
    const chat = { onChat: vi.fn(), onStatus: vi.fn() };
    const offRail = subscribeRail(RAIL_ROOM, rail)!;
    const offChat = subscribeRailChat(RAIL_ROOM, chat)!;
    await flush();
    expect([...fake.state.channels.keys()].sort()).toEqual([`room:${RAIL_ROOM}:rail`, `room:${RAIL_ROOM}:railchat`]);
    const railCh = fake.state.channels.get(`room:${RAIL_ROOM}:rail`)!;
    railCh.handlers.get("view")!({ payload: { gameId: "g" } });
    railCh.statusCb!("SUBSCRIBED");
    expect(rail.onView).toHaveBeenCalledWith({ gameId: "g" });
    expect(rail.onStatus).toHaveBeenCalledWith("SUBSCRIBED");
    const chatCh = fake.state.channels.get(`room:${RAIL_ROOM}:railchat`)!;
    chatCh.handlers.get("chat")!({ payload: { id: "m" } });
    expect(chat.onChat).toHaveBeenCalledWith({ id: "m" });
    offRail();
    offChat();
  });

  it("two listeners share one rail channel", async () => {
    const other = "44444444-4444-4444-8444-444444444444";
    const offA = subscribeRail(other, {})!;
    const offB = subscribeRail(other, {})!;
    await flush();
    expect(fake.state.created).toBe(1);
    offA();
    offB();
  });

  it("subscribes to nothing for a room id that is not a canonical uuid", () => {
    expect(subscribeRail("c1", {})).toBeNull();
    expect(subscribeRailChat("c1:chat", {})).toBeNull();
    expect(fake.state.created).toBe(0);
  });
});
