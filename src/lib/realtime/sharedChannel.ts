import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/**
 * Reference-counted sharing of one private Supabase broadcast channel per topic.
 *
 * Why this exists: the browser Supabase client is a singleton, and supabase-js hands back the
 * SAME channel object for a topic that is still in its channel list (`channel()` finds it by
 * topic). Two holders that each called `supabase.channel(topic)` and `removeChannel` on cleanup
 * would tear down each other's listeners. And a channel stays in that list until its leave
 * handshake completes, so a topic re-opened right after `removeChannel` gets the DYING channel
 * back: `.on()` binds to it, `subscribe()` is a no-op while it is leaving, and the teardown
 * then wipes the bindings. So per topic there is exactly one channel here, shared by reference
 * count, created for the first subscriber, removed (one tick later, so a quick unmount and
 * remount does not churn it) when the last one leaves, and a new channel for the same topic is
 * only created once the previous removal has settled.
 */

export interface SharedChannelDef<L extends object> {
  /** Topic passed to `supabase.channel`, e.g. `room:<id>`. */
  topic: string;
  /** Attach the broadcast handlers. `each` calls a function on every current listener, isolated from throws. */
  bind: (channel: RealtimeChannel, each: Each<L>) => void;
  /** Called for every subscribe status of the channel (SUBSCRIBED, CHANNEL_ERROR, CLOSED, ...). */
  onStatus?: (status: string, each: Each<L>) => void;
  /** Called for a listener that joins a channel that already has a status, with that status. */
  replayStatus?: (status: string, listener: L) => void;
}

export type Each<L> = (fn: (listener: L) => void) => void;

interface Handle<L> {
  listener: L;
}

interface Entry<L extends object> {
  refs: number;
  handles: Set<Handle<L>>;
  status: string | null;
  teardown: () => void;
}

const entries = new Map<string, Entry<object>>();
/** Removals that have not settled yet, by topic. Never rejects. */
const removals = new Map<string, Promise<unknown>>();

function guarded(fn: () => void, topic: string) {
  try {
    fn();
  } catch (error) {
    console.error(`[realtime] listener for ${topic} threw`, error);
  }
}

export function subscribeShared<L extends object>(def: SharedChannelDef<L>, listener: L): () => void {
  let entry = entries.get(def.topic) as Entry<L> | undefined;
  if (!entry) {
    entry = openEntry(def);
    entries.set(def.topic, entry as Entry<object>);
  }
  const shared = entry;
  const handle: Handle<L> = { listener };
  shared.handles.add(handle);
  shared.refs++;
  if (shared.status !== null && def.replayStatus) {
    const status = shared.status;
    guarded(() => def.replayStatus!(status, listener), def.topic);
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    shared.handles.delete(handle);
    shared.refs--;
    if (shared.refs > 0) return;
    setTimeout(() => {
      // Someone re-subscribed during the grace tick: keep the channel.
      if (shared.refs > 0 || entries.get(def.topic) !== (shared as Entry<object>)) return;
      entries.delete(def.topic);
      shared.teardown();
    }, 0);
  };
}

function openEntry<L extends object>(def: SharedChannelDef<L>): Entry<L> {
  const supabase = createClient();
  const handles = new Set<Handle<L>>();
  const each: Each<L> = (fn) => {
    for (const h of [...handles]) guarded(() => fn(h.listener), def.topic);
  };

  let cancelled = false;
  let channel: RealtimeChannel | null = null;
  const entry: Entry<L> = {
    refs: 0,
    handles,
    status: null,
    teardown: () => {
      cancelled = true;
      // Never created (still waiting for an earlier removal): nothing to remove.
      if (channel) removeChannel(def.topic, channel);
    },
  };

  void (async () => {
    // A channel for this topic is still being removed: supabase-js would hand it back to us.
    const pending = removals.get(def.topic);
    if (pending) await pending;
    if (cancelled) return;
    // Private channel: only authenticated room members may subscribe (RLS on
    // realtime.messages). setAuth() puts the user JWT on the socket first.
    const created = supabase.channel(def.topic, { config: { private: true } });
    channel = created;
    def.bind(created, each);
    try {
      await supabase.realtime.setAuth();
    } catch (error) {
      console.error(`[realtime] setAuth failed for ${def.topic}`, error);
      return;
    }
    if (cancelled) return; // teardown already removed the channel
    created.subscribe((status) => {
      entry.status = status;
      def.onStatus?.(status, each);
    });
  })();

  function removeChannel(topic: string, ch: RealtimeChannel) {
    const done: Promise<unknown> = Promise.resolve(supabase.removeChannel(ch))
      .catch(() => {})
      .then(() => {
        if (removals.get(topic) === done) removals.delete(topic);
      });
    removals.set(topic, done);
  }

  return entry;
}
