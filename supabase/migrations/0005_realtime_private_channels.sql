-- Make room Realtime broadcast channels PRIVATE (fixes audit ACC-001).
--
-- Before this, `room:<id>` (game/lobby) and `room:<id>:chat` were public topics:
-- anyone holding the public anon key could open a websocket and subscribe to any
-- room's chat, reading every message, GIF URL, and sender UUID across all rooms.
--
-- Realtime Authorization gates *receiving* (subscribe) via an RLS SELECT policy on
-- realtime.messages. Clients now subscribe with `{ config: { private: true } }` and
-- must present a valid user JWT (client calls realtime.setAuth()). Server-side sends
-- go through the HTTP broadcast API with the service_role key, which bypasses RLS —
-- so lib/game/api.ts `broadcast()` is unchanged.
--
-- Topic shapes, both gated by the same room membership:
--   room:<uuid>          game state updates + lobby events
--   room:<uuid>:<suffix> e.g. room:<uuid>:chat
-- split_part(topic, ':', 2) is the room uuid in both cases. Compared as text so a
-- malformed topic can never raise a cast error inside the policy (it just fails to
-- match and access is denied).

drop policy if exists "room members receive room broadcasts" on realtime.messages;

create policy "room members receive room broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and realtime.topic() like 'room:%'
  and exists (
    select 1
    from public.room_players p
    where p.room_id::text = split_part(realtime.topic(), ':', 2)
      and p.profile_id = (select auth.uid())
  )
);
