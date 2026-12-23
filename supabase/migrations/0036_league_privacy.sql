-- League privacy tiers: Invite only / By request / Public (slice A, the server core).
-- Spec: docs/superpowers/specs/2026-11-20-league-privacy-tiers-design.md (owner answers of 2026-11-20:
-- browse lists Public only; outsider rail of an existing public league only after the admin confirms;
-- no separate members-only rail switch; outsiders do not see the ruleset of By request leagues;
-- hidden members are left out of the outsider roster; show_on_profile defaults true for new
-- memberships and the backfill hides existing members of non-public leagues; the join code bypasses
-- the By request queue).
--
-- What this adds (additive and RE-RUNNABLE: every statement is guarded or a replace; the one
-- backfill runs only when the column is created):
--   leagues.visibility        check widened to ('invite_only','request','public'). No row changes level.
--   leagues.rail_public_at    outsiders may use the rail of a Public league only when this is set
--                             (null for every existing league: the admin confirms in the UI).
--   league_members.show_on_profile  default true; existing members of NON-public leagues are
--                             backfilled false so an existing Invite only league shows "N members"
--                             and no names to an outsider until members opt in.
--   league_join_requests      server-only (RLS on, no policies, browser roles revoked, like
--                             league_invites): one row per league and requester, a re-request revives
--                             the row. Caps by trigger (advisory locks, league lock first), expiry
--                             computed from created_at (no cron).
--   invite code hygiene       the browser role loses table-wide SELECT on public.leagues and gets a
--                             column list WITHOUT invite_code. See section 4 for why this is safe.
--   rail functions            rail_access (outsider branch) and rail_touch (outsider cap) REPLACED;
--                             the two realtime policies and the can_rail_* wrappers are NOT touched.
--   set_league_level          one transaction for a level change (service role only).
--
-- Caps (the TypeScript copy is src/lib/leagues/limits.ts; privacyLimitsMigration.test.ts keeps them equal):
--   MAX_PENDING_REQUESTS_PER_LEAGUE = 50   pending join requests per league
--   MAX_PENDING_REQUESTS_PER_PLAYER = 10   pending join requests per requester
--   REQUEST_EXPIRY_DAYS = 30               an older pending request does not count and is not listed
--   MAX_RAIL_OUTSIDERS_PER_GAME = 15       of the 25 rail viewers of a game at most 15 are outsiders
--
-- Rollout order: this migration BEFORE the code. On its own it changes nothing for players: no row
-- has level `request`, rail_public_at is null everywhere (so no outsider passes rail_access), the old
-- four-argument rail_touch call still works (the new arguments have defaults) and old code never
-- selects invite_code through a browser role. A code rollback is safe: old code treats `request` like
-- invite_only (stricter) and ignores rail_public_at.
-- A down-script is the comment block at the end of this file.

-- ---------------------------------------------------------------------------------------------
-- 1. leagues: the third level and the outsider-rail confirmation.
-- ---------------------------------------------------------------------------------------------

alter table public.leagues drop constraint if exists leagues_visibility_check;
alter table public.leagues
  add constraint leagues_visibility_check check (visibility in ('invite_only', 'request', 'public'));

alter table public.leagues add column if not exists rail_public_at timestamptz;

-- ---------------------------------------------------------------------------------------------
-- 2. league_members.show_on_profile. The backfill runs only when the column is created, so a
--    re-run never resets a choice a member made later.
-- ---------------------------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public' and table_name = 'league_members' and column_name = 'show_on_profile'
  ) then
    alter table public.league_members add column show_on_profile boolean not null default true;
    -- Existing members of public leagues keep true (their membership is already visible to every
    -- signed-in user); members of non-public leagues are hidden until they opt in.
    update public.league_members
       set show_on_profile = false
     where league_id in (select id from public.leagues where visibility <> 'public');
  end if;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Join requests. Server-only.
-- ---------------------------------------------------------------------------------------------

create table if not exists public.league_join_requests (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'closed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  unique (league_id, requester_id)
);

create index if not exists league_join_requests_pending_idx
  on public.league_join_requests (league_id) where status = 'pending';
create index if not exists league_join_requests_requester_idx
  on public.league_join_requests (requester_id, status);

alter table public.league_join_requests enable row level security;
revoke all on table public.league_join_requests from anon, authenticated;

-- Caps on pending requests. Fires on a new row and when a row is (re)set to pending (a revival after
-- a decline or a withdrawal). The league lock is always taken first and the requester lock second,
-- like league_member_caps (0026), so two concurrent requests cannot deadlock. Requests older than 30
-- days are expired and neither count nor block.
create or replace function public.league_join_request_caps()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'pending' then
    return new;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('league_join_requests:' || new.league_id::text, 0));
  if (
    select pg_catalog.count(*)
    from public.league_join_requests r
    where r.league_id = new.league_id
      and r.status = 'pending'
      and r.id <> new.id
      and r.created_at > pg_catalog.now() - interval '30 days'
  ) >= 50 then
    raise exception 'league request queue is full' using errcode = 'P0001';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('join_requests_by:' || new.requester_id::text, 0));
  if (
    select pg_catalog.count(*)
    from public.league_join_requests r
    where r.requester_id = new.requester_id
      and r.status = 'pending'
      and r.id <> new.id
      and r.created_at > pg_catalog.now() - interval '30 days'
  ) >= 10 then
    raise exception 'too many pending join requests' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.league_join_request_caps() from public, anon, authenticated;

drop trigger if exists league_join_requests_caps on public.league_join_requests;
create trigger league_join_requests_caps
  before insert or update of status, created_at on public.league_join_requests
  for each row execute function public.league_join_request_caps();

-- ---------------------------------------------------------------------------------------------
-- 4. Invite code hygiene. `invite_code` of a PUBLIC league is readable today through PostgREST by
--    any signed-in user (the policy "read public or own leagues" shows the whole row). Revoke the
--    table-wide SELECT and grant a column list without invite_code (and without rail_public_at).
--
--    Why this cannot break a reader (all verified by grep, see the PR): every read of `public.leagues`
--    in the app goes through the SERVICE client (service_role bypasses grants); no browser client, no
--    cookie-session (`authenticated`) client, no realtime subscription, no `select *`, no embed such
--    as `leagues(...)` inside a browser-role select, and no `league_leaderboard` read touches it.
--    No RLS policy of another table reads leagues columns (the policy on leagues itself uses
--    `visibility` and `id`, both granted; `is_league_member` is SECURITY DEFINER). The
--    analytics.leagues view runs with its OWNER's rights (no security_invoker), so posthog_reader
--    is unaffected. Revoking at table level also drops any column grant, hence revoke first, then grant.
--    anon never had a policy on leagues; its table-level SELECT is dropped too (no behaviour change).
-- ---------------------------------------------------------------------------------------------

revoke select on public.leagues from anon, authenticated;
grant select (id, name, visibility, ruleset, admin_id, created_at) on public.leagues to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 5. Rail functions. REPLACE the bodies of rail_access and rail_touch only. rail_room_ok, the two
--    wrappers can_rail_room / can_rail_chat and the two realtime policies of 0035 keep their exact text.
-- ---------------------------------------------------------------------------------------------

alter table public.rail_viewers add column if not exists is_outsider boolean not null default false;

-- May `p_uid` receive the rail of `p_room`?
--   seated at the table    -> chat only (unchanged)
--   a league member        -> yes (unchanged)
--   anyone else (outsider) -> yes only when the room's league is PUBLIC and the admin confirmed
--                             (rail_public_at is set), and the caller is a real account, not an
--                             anonymous sign-in (hardening: "signed in" must mean "has an account").
-- rail_room_ok (every seated player is a league member, rail on, game playing) still applies first.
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
      else
        exists (
          select 1
          from public.rooms r
          join public.league_members lm on lm.league_id = r.league_id
          where r.id = p_room and lm.profile_id = p_uid
        )
        or exists (
          select 1
          from public.rooms r
          join public.leagues l on l.id = r.league_id
          where r.id = p_room
            and l.visibility = 'public'
            and l.rail_public_at is not null
            and not exists (select 1 from auth.users u where u.id = p_uid and u.is_anonymous)
        )
    end;
$$;

-- A changed argument list is an overload, not a replace: drop the old four-argument function.
drop function if exists public.rail_touch(uuid, uuid, integer, integer);

-- Register or refresh one viewer on one game (as 0035) with an outsider cap.
--   outcome 'new' / 'seen' / 'full' / 'busy' as before; 'full' also when p_is_outsider and the game
--   already has p_outsider_cap outsiders watching (so members always keep p_cap - p_outsider_cap
--   places: 25 - 15 = 10). A viewer already on the game keeps their place (outcome 'seen') and the
--   is_outsider flag follows the caller's current status (a joined outsider becomes a member).
create or replace function public.rail_touch(
  p_game uuid, p_profile uuid, p_cap integer default 25, p_per_viewer integer default 2,
  p_is_outsider boolean default false, p_outsider_cap integer default 15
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
    update public.rail_viewers v
       set seen_at = pg_catalog.now(), is_outsider = coalesce(p_is_outsider, false)
     where v.game_id = p_game and v.profile_id = p_profile;
    v_outcome := 'seen';
  elsif (select pg_catalog.count(*) from public.rail_viewers v where v.profile_id = p_profile) >= p_per_viewer then
    v_outcome := 'busy';
  elsif (select pg_catalog.count(*) from public.rail_viewers v where v.game_id = p_game) >= p_cap then
    v_outcome := 'full';
  elsif coalesce(p_is_outsider, false)
    and (select pg_catalog.count(*) from public.rail_viewers v where v.game_id = p_game and v.is_outsider) >= p_outsider_cap then
    v_outcome := 'full';
  else
    insert into public.rail_viewers (game_id, profile_id, seen_at, is_outsider)
    values (p_game, p_profile, pg_catalog.now(), coalesce(p_is_outsider, false));
    v_outcome := 'new';
  end if;

  return query
    select v_outcome,
           (select pg_catalog.count(*)::integer from public.rail_viewers v
            where v.game_id = p_game and v.seen_at > pg_catalog.now() - interval '60 seconds');
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. One transaction for a level change (called by PATCH /api/leagues/[id] with the service role).
--    - sets the level; stamps rail_public_at when the league goes Public, clears it when it leaves
--      Public; while it stays Public p_rail_public true stamps (if null) and false clears
--      (null leaves it as it is)
--    - rotates the invite code when the league leaves Public (it was readable to every signed-in
--      user while public); 12 hex characters like the column default
--    - closes pending join requests when the league goes Public or Invite only (no cooldown)
--    - when outsiders lose the rail: deletes the rail viewers who are not members of the league and
--      returns the playing rooms of the league so the route can send `ended` to open clients
-- ---------------------------------------------------------------------------------------------

create or replace function public.set_league_level(p_league uuid, p_visibility text, p_rail_public boolean)
returns table (new_invite_code text, new_rail_public_at timestamptz, ended_rooms uuid[])
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_vis text;
  v_old_rail timestamptz;
  v_code text;
  v_rail timestamptz;
  v_lost boolean;
  v_ended uuid[] := '{}';
begin
  if p_visibility is null or p_visibility not in ('invite_only', 'request', 'public') then
    raise exception 'invalid league level' using errcode = '22023';
  end if;

  select l.visibility, l.rail_public_at, l.invite_code
    into v_old_vis, v_old_rail, v_code
    from public.leagues l
   where l.id = p_league
     for update;
  if not found then
    raise exception 'league not found' using errcode = 'P0002';
  end if;

  if p_visibility <> 'public' then
    v_rail := null;
  elsif v_old_vis <> 'public' then
    v_rail := pg_catalog.now();
  elsif p_rail_public is true then
    v_rail := coalesce(v_old_rail, pg_catalog.now());
  elsif p_rail_public is false then
    v_rail := null;
  else
    v_rail := v_old_rail;
  end if;

  if v_old_vis = 'public' and p_visibility <> 'public' then
    v_code := pg_catalog.substr(pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 12);
  end if;

  update public.leagues l
     set visibility = p_visibility, rail_public_at = v_rail, invite_code = v_code
   where l.id = p_league;

  if p_visibility in ('public', 'invite_only') and v_old_vis <> p_visibility then
    update public.league_join_requests r
       set status = 'closed', decided_at = pg_catalog.now()
     where r.league_id = p_league and r.status = 'pending';
  end if;

  v_lost := v_old_rail is not null and v_old_vis = 'public' and v_rail is null;
  if v_lost then
    delete from public.rail_viewers rv
     where rv.game_id in (
             select g.id from public.games g join public.rooms r on r.id = g.room_id where r.league_id = p_league
           )
       and not exists (
             select 1 from public.league_members lm
              where lm.league_id = p_league and lm.profile_id = rv.profile_id
           );
    select coalesce(pg_catalog.array_agg(r.id), '{}')
      into v_ended
      from public.rooms r
     where r.league_id = p_league and r.status = 'playing';
  end if;

  return query select v_code, v_rail, v_ended;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Grants. Re-state them (a replaced or recreated function must not widen anything).
-- ---------------------------------------------------------------------------------------------

revoke all on function public.rail_access(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.rail_touch(uuid, uuid, integer, integer, boolean, integer) from public, anon, authenticated;
revoke all on function public.set_league_level(uuid, text, boolean) from public, anon, authenticated;

grant execute on function public.rail_access(uuid, uuid, boolean) to service_role;
grant execute on function public.rail_touch(uuid, uuid, integer, integer, boolean, integer) to service_role;
grant execute on function public.set_league_level(uuid, text, boolean) to service_role;
-- can_rail_room / can_rail_chat were not replaced: their grants (authenticated) from 0035 stand.

-- ---------------------------------------------------------------------------------------------
-- DOWN SCRIPT (not run by the migration; run by hand to undo it, in this order; roll the code back
-- first. Rolling back drops every By request league's level, so first run
--   update public.leagues set visibility = 'invite_only' where visibility = 'request';
-- ):
--
--   drop function if exists public.set_league_level(uuid, text, boolean);
--   -- restore the 0035 bodies of rail_touch (4 arguments) and rail_access (members only): re-run those
--   -- two `create or replace function` statements from 0035_league_rail.sql after:
--   drop function if exists public.rail_touch(uuid, uuid, integer, integer, boolean, integer);
--   alter table public.rail_viewers drop column if exists is_outsider;
--   grant select on public.leagues to authenticated;   -- table-wide again (the column list is wiped)
--   grant select on public.leagues to anon;
--   drop trigger if exists league_join_requests_caps on public.league_join_requests;
--   drop function if exists public.league_join_request_caps();
--   drop table if exists public.league_join_requests;
--   alter table public.league_members drop column if exists show_on_profile;
--   alter table public.leagues drop column if exists rail_public_at;
--   alter table public.leagues drop constraint if exists leagues_visibility_check;
--   alter table public.leagues add constraint leagues_visibility_check check (visibility in ('invite_only', 'public'));
-- ---------------------------------------------------------------------------------------------
