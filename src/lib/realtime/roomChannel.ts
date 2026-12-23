import type { GameEvent } from "@/engine/types";
import { subscribeShared } from "./sharedChannel";
import { playerViewTopic, railChatTopic, railTopic } from "./topics";

/** Payload of the `update` broadcast the server sends on every move and on every new game. */
export interface RoomUpdate {
  gameId?: string;
  version?: number;
  events?: GameEvent[];
}

export interface RoomListeners {
  /** A player joined or left the lobby. */
  onLobby?: () => void;
  /** A move happened, or a new game was dealt. */
  onUpdate?: (update: RoomUpdate) => void;
  /**
   * The channel joined or rejoined. Fires once per join and once per reconnect, for listeners
   * that were registered when it happened. A listener added to a channel that is already
   * joined gets no initial call.
   */
  onSubscribed?: () => void;
}

/**
 * Subscribe to the room's private `room:<id>` broadcast channel. One channel per room, shared
 * by reference count (see sharedChannel.ts). A listener that throws is logged and does not
 * stop the others. Returns the unsubscribe function.
 */
export function subscribeRoom(roomId: string, listeners: RoomListeners): () => void {
  return subscribeShared<RoomListeners>(
    {
      topic: `room:${roomId}`,
      bind: (channel, each) => {
        channel
          .on("broadcast", { event: "lobby" }, () => each((l) => l.onLobby?.()))
          .on("broadcast", { event: "update" }, (message: { payload?: RoomUpdate }) => {
            const update = message.payload ?? {};
            each((l) => l.onUpdate?.(update));
          });
      },
      onStatus: (status, each) => {
        if (status === "SUBSCRIBED") each((l) => l.onSubscribed?.());
      },
    },
    listeners,
  );
}

/** Listeners of the room's chat topic. */
export interface RoomChatListeners {
  /** A `chat` broadcast arrived (text, gif or emote), payload as sent by the chat route. */
  onChat?: (payload: unknown) => void;
  /** Every subscribe status of the channel; a listener joining an already-live channel gets the current one. */
  onStatus?: (status: string) => void;
}

/** Listeners of one player's private view topic. */
export interface PlayerViewListeners {
  /** A `view` broadcast arrived; the payload is untrusted until `checkPushedView` accepts it. */
  onView?: (payload: unknown) => void;
  /** Every subscribe status of the channel; a listener joining an already-live channel gets the current one. */
  onStatus?: (status: string) => void;
}

/**
 * Subscribe to the caller's own private `room:<room>:u:<profile>` topic, where the server pushes
 * that player's redacted view after every move (DEV-557 step 4). Authorised by the RLS policy of
 * migration 0017: only the topic ending in the caller's own auth id. Shared like the others.
 * Returns null (and subscribes to nothing) when an id is not a canonical uuid.
 */
export function subscribePlayerView(
  roomId: string, profileId: string, listeners: PlayerViewListeners,
): (() => void) | null {
  const topic = playerViewTopic(roomId, profileId);
  if (!topic) return null;
  return subscribeShared<PlayerViewListeners>(
    {
      topic,
      bind: (channel, each) => {
        channel.on("broadcast", { event: "view" }, (message: { payload: unknown }) => {
          each((l) => l.onView?.(message.payload));
        });
      },
      onStatus: (status, each) => each((l) => l.onStatus?.(status)),
      replayStatus: (status, l) => l.onStatus?.(status),
    },
    listeners,
  );
}

/** Listeners of the league rail's spectator view topic. */
export interface RailListeners {
  /** A `view` broadcast arrived; the payload is untrusted until the rail client has checked it. */
  onView?: (payload: unknown) => void;
  /** Every subscribe status of the channel; a listener joining an already-live channel gets the current one. */
  onStatus?: (status: string) => void;
}

/**
 * Subscribe to the room's private `room:<room>:rail` topic, where the server pushes the ONE
 * spectator view after every move of a league room whose host left the rail on. Authorised by the
 * RLS policy of migration 0035; shared like the others. Returns null when the id is not a canonical uuid.
 */
export function subscribeRail(roomId: string, listeners: RailListeners): (() => void) | null {
  const topic = railTopic(roomId);
  if (!topic) return null;
  return subscribeShared<RailListeners>(
    {
      topic,
      bind: (channel, each) => {
        channel.on("broadcast", { event: "view" }, (message: { payload: unknown }) => {
          each((l) => l.onView?.(message.payload));
        });
      },
      onStatus: (status, each) => each((l) => l.onStatus?.(status)),
      replayStatus: (status, l) => l.onStatus?.(status),
    },
    listeners,
  );
}

/** Subscribe to the room's private `room:<room>:railchat` topic (rail chat), shared like the others. */
export function subscribeRailChat(roomId: string, listeners: RoomChatListeners): (() => void) | null {
  const topic = railChatTopic(roomId);
  if (!topic) return null;
  return subscribeShared<RoomChatListeners>(
    {
      topic,
      bind: (channel, each) => {
        channel.on("broadcast", { event: "chat" }, (message: { payload: unknown }) => {
          each((l) => l.onChat?.(message.payload));
        });
      },
      onStatus: (status, each) => each((l) => l.onStatus?.(status)),
      replayStatus: (status, l) => l.onStatus?.(status),
    },
    listeners,
  );
}

/** Subscribe to the room's private `room:<id>:chat` broadcast channel, shared like `subscribeRoom`. */
export function subscribeRoomChat(roomId: string, listeners: RoomChatListeners): () => void {
  return subscribeShared<RoomChatListeners>(
    {
      topic: `room:${roomId}:chat`,
      bind: (channel, each) => {
        channel.on("broadcast", { event: "chat" }, (message: { payload: unknown }) => {
          each((l) => l.onChat?.(message.payload));
        });
      },
      onStatus: (status, each) => each((l) => l.onStatus?.(status)),
      replayStatus: (status, l) => l.onStatus?.(status),
    },
    listeners,
  );
}
