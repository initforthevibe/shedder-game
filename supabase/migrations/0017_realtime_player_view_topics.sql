-- DEV-557 step 4: per-player view broadcasts on PRIVATE topics.
--
-- After a move the server pushes each seated player their own redacted view over
--   room:<room uuid>:u:<profile uuid>
-- so the other clients no longer refetch GET /api/games/[id]/view. A view contains the receiver's
-- own hand, so the one rule that matters here: a user may receive ONLY the topic whose last
-- segment is their own auth.uid(). Spec and threat model:
-- docs/superpowers/specs/2026-11-17-view-in-broadcast-design.md
--
-- !! The existing room policy (0005) matches `room:%` and the room uuid in segment 2, so it would
-- also have matched `room:<room>:u:<profile>` for EVERY member of the room (policies are OR-ed).
-- That would let any seated player subscribe to another player's topic and read their hand. So
-- this migration first narrows the 0005 policy to the exact two shapes that exist today,
--   room:<uuid>          game updates + lobby events
--   room:<uuid>:chat     chat
-- as a positive allow-list (anchored regex), and only then adds the per-player policy. Both
-- policies are SELECT-only for role `authenticated`; there is deliberately NO insert policy, so a
-- browser can never publish to any of these topics (only the service role, via the HTTP API, can).
--
-- Rollout order: this migration BEFORE the code that publishes and subscribes. Applied alone it
-- changes nothing for players: the two old shapes keep exactly their old access. Re-runnable.

drop policy if exists "room members receive room broadcasts" on realtime.messages;

create policy "room members receive room broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and realtime.topic() ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(:chat)?$'
  and exists (
    select 1
    from public.room_players p
    where p.room_id::text = split_part(realtime.topic(), ':', 2)
      and p.profile_id = (select auth.uid())
  )
);

drop policy if exists "players receive their own view" on realtime.messages;

create policy "players receive their own view"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  -- exactly room:<uuid>:u:<uuid>, lower-case canonical uuids, nothing before or after
  and realtime.topic() ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:u:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  -- the recipient segment is the caller's own id: exact text equality, null never equals
  and split_part(realtime.topic(), ':', 4) = (select auth.uid())::text
  -- and the caller sits in that room (same rule as /view, and defence in depth)
  and exists (
    select 1
    from public.room_players p
    where p.room_id::text = split_part(realtime.topic(), ':', 2)
      and p.profile_id = (select auth.uid())
  )
);
