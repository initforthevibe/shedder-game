-- DEV league rail (spectating): slice A, the security core.
-- Spec: docs/superpowers/specs/2026-11-19-league-spectating-design.md (decisions of 2026-11-20:
-- every seated player must be a league member, rail chat is opt-in for players, public leagues do
-- NOT let non-members watch, caps 25 viewers per game and 2 games per viewer).
--
-- What this adds (all additive, re-runnable, nothing existing is touched):
--   rooms.rail_enabled      host opt-out, default on. Set only by PATCH /api/rooms/[id] (service role).
--   rail_viewers            who is watching which game right now. SERVER-ONLY: RLS on, no policies,
--                           browser roles revoked (like follows / profile_invites). Rows are written
--                           only by rail_touch / the leave route, through the service role.
--   rail_room_ok            the one predicate "this room can be railed" (internal, service role).
--   rail_access             the predicate with the caller (internal, service role).
--   can_rail_room / can_rail_chat   thin wrappers on auth.uid(): the ONLY functions the browser
--                           role `authenticated` may execute, because the realtime policies call
--                           them AS that role.
--   rail_touch / rail_count / rail_live   service-role helpers for the routes.
--   two realtime.messages policies (SELECT only, NO insert policy, so browsers never publish):
--       room:<uuid>:rail       the one spectator view topic (identical payload for every viewer)
--       room:<uuid>:railchat   rail chat, readable by railers and, opt-in client side, by players
--
-- !! Why the policy calls a function. The browser cannot read `rooms` (RLS: seated players only),
-- and the question "is the caller a member of the league this room belongs to" needs `rooms`,
-- `room_players` and `league_members` together. A SECURITY DEFINER function answers it.
-- Which role evaluates it: a policy expression runs AS the querying role (`authenticated`, set by
-- Realtime), so `authenticated` needs EXECUTE on the function the policy calls, and only on
-- that. The wrappers take NO user id: they read auth.uid() themselves. A caller who invokes them
-- through PostgREST (/rest/v1/rpc/can_rail_room) can therefore only ask about THEMSELVES, never
-- probe whether another profile may watch. The two-argument rail_access (any uid) is executable
-- by the service role only.
--
-- !! SQL does not promise that the arms of an AND are evaluated left to right, so the policies
-- guard the ::uuid cast with CASE (CASE does short-circuit): a topic that fails the anchored regex
-- is rejected without any cast ever running (no cast error can break the policy for other topics).
--
-- The existing policies stay exactly as they are. 0005 / 0017 match anchored regexes
-- `^room:<uuid>(:chat)?$` and `^room:<uuid>:u:<uuid>$`; neither matches `:rail` or `:railchat`,
-- and the new policies match neither of theirs, so no topic gains a reader by accident.
--
-- Rollout order: this migration BEFORE the code (it changes nothing for players on its own: no
-- message is published to the new topics and no route calls the functions until the code ships).
-- A down-script is the comment block at the end of this file.

-- ---------------------------------------------------------------------------------------------
-- 1. The host's switch.
-- ---------------------------------------------------------------------------------------------

alter table public.rooms add column if not exists rail_enabled boolean not null default true;

-- ---------------------------------------------------------------------------------------------
-- 2. Presence: who is on the rail. Server-only.
--    MAX_RAIL_VIEWERS_PER_GAME = 25, MAX_RAIL_GAMES_PER_VIEWER = 2, RAIL_VIEWER_TTL_SECONDS = 60
--    (src/lib/rail/limits.ts; a test keeps them equal to this file).
-- ---------------------------------------------------------------------------------------------

create table if not exists public.rail_viewers (
  game_id uuid not null references public.games (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (game_id, profile_id)
);
create index if not exists rail_viewers_profile_idx on public.rail_viewers (profile_id, seen_at);

alter table public.rail_viewers enable row level security;
revoke all on table public.rail_viewers from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 3. The rule. One definition, used by the realtime policies, the routes and the live list.
-- ---------------------------------------------------------------------------------------------

-- A room can be railed when it belongs to a league, the host left the rail on, a game is being
-- played, and EVERY seated player is a member of that league (a stranger who joined by code never
-- agreed to be shown to the league).
create or replace function public.rail_room_ok(p_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rooms r
    where r.id = p_room
      and r.league_id is not null
      and r.rail_enabled
      and r.status = 'playing'
      and exists (select 1 from public.room_players rp where rp.room_id = r.id)
      and not exists (
        select 1
        from public.room_players rp
        where rp.room_id = r.id
          and not exists (
            select 1 from public.league_members lm
            where lm.league_id = r.league_id and lm.profile_id = rp.profile_id
          )
      )
  );
$$;

-- May `p_uid` receive the rail of `p_room`? A railer is a league member who is NOT seated at the
-- table (seated players use their own view). With p_chat the seated players are allowed as well
-- (rail chat is opt-in for them, on their device).
create or replace function public.rail_access(p_room uuid, p_uid uuid, p_chat boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_room is not null
    and p_uid is not null
    and public.rail_room_ok(p_room)
    and case
      when exists (select 1 from public.room_players rp where rp.room_id = p_room and rp.profile_id = p_uid)
        then coalesce(p_chat, false)
      else exists (
        select 1
        from public.rooms r
        join public.league_members lm on lm.league_id = r.league_id
        where r.id = p_room and lm.profile_id = p_uid
      )
    end;
$$;

-- The two wrappers the realtime policies call AS `authenticated`. No user id parameter.
create or replace function public.can_rail_room(p_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.rail_access(p_room, (select auth.uid()), false);
$$;

create or replace function public.can_rail_chat(p_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.rail_access(p_room, (select auth.uid()), true);
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Presence functions (service role only).
-- ---------------------------------------------------------------------------------------------

-- Register or refresh one viewer on one game, in one transaction, enforcing both caps.
--   outcome 'new'    the viewer was added
--   outcome 'seen'   the viewer was already there (a heartbeat or a re-open): seen_at refreshed
--   outcome 'full'   the game already has p_cap viewers (nothing written)
--   outcome 'busy'   the viewer already watches p_per_viewer other games (nothing written)
-- `watchers` is the number of live viewers of the game afterwards. Stale rows (not seen for 60 s)
-- of this game and of this viewer are removed first, so a crashed tab frees its seat after a
-- minute. Advisory locks (game, then viewer, always in this order) make the caps exact under
-- concurrency.
create or replace function public.rail_touch(
  p_game uuid, p_profile uuid, p_cap integer default 25, p_per_viewer integer default 2
)
returns table (outcome text, watchers integer)
language plpgsql
set search_path = ''
as $$
declare
  v_outcome text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('rail-game:' || p_game::text));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('rail-viewer:' || p_profile::text));

  delete from public.rail_viewers
  where (game_id = p_game or profile_id = p_profile)
    and seen_at < pg_catalog.now() - interval '60 seconds';

  if exists (select 1 from public.rail_viewers v where v.game_id = p_game and v.profile_id = p_profile) then
    update public.rail_viewers v set seen_at = pg_catalog.now()
    where v.game_id = p_game and v.profile_id = p_profile;
    v_outcome := 'seen';
  elsif (select pg_catalog.count(*) from public.rail_viewers v where v.profile_id = p_profile) >= p_per_viewer then
    v_outcome := 'busy';
  elsif (select pg_catalog.count(*) from public.rail_viewers v where v.game_id = p_game) >= p_cap then
    v_outcome := 'full';
  else
    insert into public.rail_viewers (game_id, profile_id, seen_at) values (p_game, p_profile, pg_catalog.now());
    v_outcome := 'new';
  end if;

  return query
    select v_outcome,
           (select pg_catalog.count(*)::integer from public.rail_viewers v
            where v.game_id = p_game and v.seen_at > pg_catalog.now() - interval '60 seconds');
end;
$$;

-- Live viewers per game, for several games at once (the count on the live list and the players'
-- "N watching" chip).
create or replace function public.rail_count(p_games uuid[])
returns table (game_id uuid, watchers integer)
language sql
stable
set search_path = ''
as $$
  select v.game_id, pg_catalog.count(*)::integer
  from public.rail_viewers v
  where v.game_id = any (p_games)
    and v.seen_at > pg_catalog.now() - interval '60 seconds'
  group by v.game_id;
$$;

-- The railable games of one league right now: the newest playing game of each railable room.
-- No room code and no room id leave this function's caller (the route drops room_id after it has
-- loaded the players).
create or replace function public.rail_live(p_league uuid)
returns table (game_id uuid, room_id uuid, started_at timestamptz, ruleset jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.room_id, g.created_at, g.ruleset
  from public.rooms r
  cross join lateral (
    select g2.id, g2.room_id, g2.created_at, g2.ruleset
    from public.games g2
    where g2.room_id = r.id and g2.status = 'playing'
    order by g2.created_at desc
    limit 1
  ) g
  where r.league_id = p_league
    and public.rail_room_ok(r.id)
  order by g.created_at;
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Grants. Nothing is executable by the public, anon or authenticated unless listed below.
-- ---------------------------------------------------------------------------------------------

revoke all on function public.rail_room_ok(uuid) from public, anon, authenticated;
revoke all on function public.rail_access(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.can_rail_room(uuid) from public, anon, authenticated;
revoke all on function public.can_rail_chat(uuid) from public, anon, authenticated;
revoke all on function public.rail_touch(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.rail_count(uuid[]) from public, anon, authenticated;
revoke all on function public.rail_live(uuid) from public, anon, authenticated;

grant execute on function public.rail_room_ok(uuid) to service_role;
grant execute on function public.rail_access(uuid, uuid, boolean) to service_role;
grant execute on function public.rail_touch(uuid, uuid, integer, integer) to service_role;
grant execute on function public.rail_count(uuid[]) to service_role;
grant execute on function public.rail_live(uuid) to service_role;
-- The two functions the realtime policies evaluate as `authenticated`. They answer only about the
-- caller (auth.uid()), never about another profile.
grant execute on function public.can_rail_room(uuid) to authenticated;
grant execute on function public.can_rail_chat(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 6. Realtime policies. SELECT only. NO insert policy: a browser can never publish.
-- ---------------------------------------------------------------------------------------------

drop policy if exists "league members receive rail view" on realtime.messages;

create policy "league members receive rail view"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and case
    -- exactly room:<uuid>:rail, lower-case canonical uuid, nothing before or after
    when realtime.topic() ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:rail$'
      then public.can_rail_room(split_part(realtime.topic(), ':', 2)::uuid)
    else false
  end
);

drop policy if exists "rail chat readers" on realtime.messages;

create policy "rail chat readers"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and case
    -- exactly room:<uuid>:railchat
    when realtime.topic() ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:railchat$'
      then public.can_rail_chat(split_part(realtime.topic(), ':', 2)::uuid)
    else false
  end
);

-- ---------------------------------------------------------------------------------------------
-- DOWN SCRIPT (not run by the migration; run by hand to undo it, in this order):
--
--   drop policy if exists "rail chat readers" on realtime.messages;
--   drop policy if exists "league members receive rail view" on realtime.messages;
--   drop function if exists public.rail_live(uuid);
--   drop function if exists public.rail_count(uuid[]);
--   drop function if exists public.rail_touch(uuid, uuid, integer, integer);
--   drop function if exists public.can_rail_chat(uuid);
--   drop function if exists public.can_rail_room(uuid);
--   drop function if exists public.rail_access(uuid, uuid, boolean);
--   drop function if exists public.rail_room_ok(uuid);
--   drop table if exists public.rail_viewers;
--   alter table public.rooms drop column if exists rail_enabled;
--
-- Deploy the code that reads rooms.rail_enabled or calls these functions only after this
-- migration; roll the code back before running the down script.
-- ---------------------------------------------------------------------------------------------
