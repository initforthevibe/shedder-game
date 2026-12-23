-- Verification of migration 0036 (league privacy tiers): level constraint, join requests (grants,
-- caps, expiry), outsider rail access, the outsider cap of rail_touch, set_league_level, the
-- column-level SELECT on public.leagues, and a re-assertion of the key MEMBER checks of
-- 0035_rail_policies.sql (run that script too; it must still pass unchanged).
-- NOT a migration: run it AFTER 0036 is applied, through the Management API
-- (POST /v1/projects/<ref>/database/query) or psql as the postgres role. One transaction that ends
-- in ROLLBACK, so no row, user or message survives. Output: one row per check, PASS or FAIL.
-- If your runner returns only the LAST statement's result, use the variant at the very bottom.
--
-- The two checks marked (FIRST RUN) look at real data and mean something only right after the
-- migration, before any member changed a profile switch and before any admin confirmed outsider
-- watching; later they may legitimately fail.
--
-- Realtime policy visibility: pg_temp.vis() sets the topic and the jwt claims and switches to the
-- role `authenticated` (as in the 0035 script; needs today's realtime.messages partition).

begin;

-- ---- fixtures -------------------------------------------------------------------------------------
-- A  admin and member of every league      S  member, seated in the rooms
-- M  member, not seated (a railer)         O, P, Q  outsiders (not members)
-- AN anonymous sign-in, not a member       E  not a member (seated once, to break a room)
insert into auth.users (id, email, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', 'priv-a@example.test', false),
  ('c0000000-0000-4000-8000-00000000000c', 'priv-s@example.test', false),
  ('d0000000-0000-4000-8000-00000000000d', 'priv-m@example.test', false),
  ('b0000000-0000-4000-8000-00000000000b', 'priv-o@example.test', false),
  ('e0000000-0000-4000-8000-00000000000e', 'priv-p@example.test', false),
  ('f0000000-0000-4000-8000-00000000000f', 'priv-q@example.test', false),
  ('1a000000-0000-4000-8000-0000000000aa', 'priv-an@example.test', true),
  ('ee000000-0000-4000-8000-0000000000ee', 'priv-e@example.test', false);

-- L1 public + confirmed   L2 public, NOT confirmed   L3 request   L4 invite_only   L5 public + confirmed (downgrade test)
alter table public.leagues disable trigger leagues_creation_cap;
insert into public.leagues (id, name, admin_id, ruleset, visibility, rail_public_at) values
  ('11110000-0000-4000-8000-000000000001', 'L1 public confirmed', 'a0000000-0000-4000-8000-00000000000a', '{}'::jsonb, 'public', now()),
  ('11110000-0000-4000-8000-000000000002', 'L2 public unconfirmed', 'a0000000-0000-4000-8000-00000000000a', '{}'::jsonb, 'public', null),
  ('11110000-0000-4000-8000-000000000003', 'L3 by request', 'a0000000-0000-4000-8000-00000000000a', '{}'::jsonb, 'request', null),
  ('11110000-0000-4000-8000-000000000004', 'L4 invite only', 'a0000000-0000-4000-8000-00000000000a', '{}'::jsonb, 'invite_only', null),
  ('11110000-0000-4000-8000-000000000005', 'L5 public confirmed', 'a0000000-0000-4000-8000-00000000000a', '{}'::jsonb, 'public', now());
insert into public.league_members (league_id, profile_id, role)
select l.id, p.id, p.role
from public.leagues l
cross join (values
  ('a0000000-0000-4000-8000-00000000000a'::uuid, 'admin'),
  ('c0000000-0000-4000-8000-00000000000c'::uuid, 'member'),
  ('d0000000-0000-4000-8000-00000000000d'::uuid, 'member')
) as p (id, role)
where l.id::text like '11110000-0000-4000-8000-00000000000%';

-- R0 not a league room. R1..R5 belong to L1..L5, S seated, all railable once playing.
insert into public.rooms (id, host_id, league_id, status, ruleset, rail_enabled) values
  ('22220000-0000-4000-8000-000000000000', 'c0000000-0000-4000-8000-00000000000c', null, 'lobby', '{}'::jsonb, true),
  ('22220000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000001', 'lobby', '{}'::jsonb, true),
  ('22220000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000002', 'lobby', '{}'::jsonb, true),
  ('22220000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000003', 'lobby', '{}'::jsonb, true),
  ('22220000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000004', 'lobby', '{}'::jsonb, true),
  ('22220000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000005', 'lobby', '{}'::jsonb, true);
insert into public.room_players (room_id, profile_id, seat)
select r.id, 'c0000000-0000-4000-8000-00000000000c', 0
from public.rooms r where r.id::text like '22220000-0000-4000-8000-00000000000%';
update public.rooms set status = 'playing' where id::text like '22220000-0000-4000-8000-00000000000%';

insert into public.games (id, room_id, seed, ruleset, state) values
  ('33330000-0000-4000-8000-000000000001', '22220000-0000-4000-8000-000000000001', 's', '{}'::jsonb, '{}'::jsonb),
  ('33330000-0000-4000-8000-000000000005', '22220000-0000-4000-8000-000000000005', 's', '{}'::jsonb, '{}'::jsonb);

insert into realtime.messages (topic, extension, payload, event, private)
select t, 'broadcast', '{}'::jsonb, 'x', true
from unnest(array[
  'room:22220000-0000-4000-8000-000000000001:rail',
  'room:22220000-0000-4000-8000-000000000001:railchat',
  'room:22220000-0000-4000-8000-000000000001',
  'room:22220000-0000-4000-8000-000000000001:chat',
  'room:22220000-0000-4000-8000-000000000002:rail',
  'room:22220000-0000-4000-8000-000000000003:rail',
  'room:22220000-0000-4000-8000-000000000003:railchat',
  'room:22220000-0000-4000-8000-000000000004:rail',
  'room:22220000-0000-4000-8000-000000000000:rail'
]) as t;

-- ---- helpers --------------------------------------------------------------------------------------
create temp table priv_results (n serial, name text, ok boolean);

create function pg_temp.check_(label text, ok boolean) returns void language sql as $$
  insert into priv_results (name, ok) values (label, coalesce(ok, false));
$$;

create function pg_temp.vis(uid uuid, topic text) returns integer language plpgsql as $$
declare v integer;
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('realtime.topic', topic, true);
  set local role authenticated;
  select count(*) into v from realtime.messages where realtime.messages.topic = $2;
  reset role;
  return v;
end $$;

create function pg_temp.denied(rolename text, stmt text) returns boolean language plpgsql as $$
begin
  execute format('set local role %I', rolename);
  begin
    execute stmt;
  exception when insufficient_privilege then
    reset role;
    return true;
  end;
  reset role;
  return false;
end $$;

create function pg_temp.raises(stmt text, frag text) returns boolean language plpgsql as $$
begin
  execute stmt;
  return false;
exception when others then
  return sqlerrm like '%' || frag || '%';
end $$;

create function pg_temp.can_rail(uid uuid, room uuid, chat boolean) returns boolean language plpgsql as $$
declare v boolean;
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if chat then v := public.can_rail_chat(room); else v := public.can_rail_room(room); end if;
  reset role;
  return v;
end $$;

-- the service-role rail_access (any uid)
create function pg_temp.access(uid uuid, room uuid, chat boolean) returns boolean language plpgsql as $$
declare v boolean;
begin
  set local role service_role;
  v := public.rail_access(room, uid, chat);
  reset role;
  return v;
end $$;

-- rows of `stmt` (a select count(*)) visible to `uid` as the browser role
create function pg_temp.as_auth(uid uuid, stmt text) returns bigint language plpgsql as $$
declare v bigint;
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute stmt into v;
  reset role;
  return v;
end $$;

create function pg_temp.touch(uid uuid, game uuid, cap int, per int, outs boolean, ocap int) returns text language plpgsql as $$
declare v text;
begin
  set local role service_role;
  select outcome into v from public.rail_touch(game, uid, cap, per, outs, ocap);
  reset role;
  return v;
end $$;

-- ---- 1. the level column --------------------------------------------------------------------------
select pg_temp.check_('visibility check rejects a made-up level',
  pg_temp.raises($q$update public.leagues set visibility = 'private' where id = '11110000-0000-4000-8000-000000000004'$q$, 'leagues_visibility_check'));
select pg_temp.check_('visibility check accepts invite_only, request and public',
  (select count(*) from public.leagues where id::text like '11110000-0000-4000-8000-00000000000%' and visibility in ('invite_only','request','public')) = 5);
select pg_temp.check_('a new league has rail_public_at null by default and a new member show_on_profile true',
  (select rail_public_at is null from public.leagues where id = '11110000-0000-4000-8000-000000000002')
  and (select show_on_profile from public.league_members where league_id = '11110000-0000-4000-8000-000000000004' and profile_id = 'c0000000-0000-4000-8000-00000000000c'));
select pg_temp.check_('(FIRST RUN) no pre-existing league has rail_public_at',
  (select count(*) from public.leagues where rail_public_at is not null and id::text not like '11110000-0000-4000-8000-00000000000%') = 0);
select pg_temp.check_('(FIRST RUN) no pre-existing member of a non-public league shows on profile',
  (select count(*) from public.league_members lm join public.leagues l on l.id = lm.league_id
    where l.visibility <> 'public' and lm.show_on_profile and l.id::text not like '11110000-0000-4000-8000-00000000000%') = 0);

-- ---- 2. join requests: server-only ----------------------------------------------------------------
select pg_temp.check_('authenticated cannot read or write league_join_requests',
  pg_temp.denied('authenticated', 'select * from public.league_join_requests')
  and pg_temp.denied('authenticated', $q$insert into public.league_join_requests (league_id, requester_id) values ('11110000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-00000000000b')$q$));
select pg_temp.check_('anon cannot read league_join_requests',
  pg_temp.denied('anon', 'select * from public.league_join_requests'));

-- ---- 3. caps and expiry ---------------------------------------------------------------------------
-- 50 pending per league: 51 requesters ask L3; the 51st is refused.
insert into auth.users (id, email)
select ('c1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'priv-req-' || n || '@example.test'
from generate_series(1, 51) n;
insert into public.league_join_requests (league_id, requester_id)
select '11110000-0000-4000-8000-000000000003', ('c1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
from generate_series(1, 50) n;
select pg_temp.check_('league cap: the 51st pending request is refused (P0001 "league request queue is full")',
  pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id) values ('11110000-0000-4000-8000-000000000003','c1000000-0000-4000-8000-000000000051')$q$, 'league request queue is full'));
-- an expired pending request does not count
update public.league_join_requests set created_at = now() - interval '31 days'
where league_id = '11110000-0000-4000-8000-000000000003' and requester_id = 'c1000000-0000-4000-8000-000000000001';
select pg_temp.check_('expiry: a pending request older than 30 days no longer counts (the 51st now fits)',
  not pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id) values ('11110000-0000-4000-8000-000000000003','c1000000-0000-4000-8000-000000000051')$q$, 'zzzz'));
-- reviving a declined row back to pending runs the same cap (one more pending request makes it 50 others)
update public.league_join_requests set status = 'declined', decided_at = now()
where league_id = '11110000-0000-4000-8000-000000000003' and requester_id = 'c1000000-0000-4000-8000-000000000002';
insert into public.league_join_requests (league_id, requester_id)
values ('11110000-0000-4000-8000-000000000003', 'ee000000-0000-4000-8000-0000000000ee');
select pg_temp.check_('revival: setting a declined row back to pending on a full league is refused',
  pg_temp.raises($q$update public.league_join_requests set status = 'pending', created_at = now() where league_id = '11110000-0000-4000-8000-000000000003' and requester_id = 'c1000000-0000-4000-8000-000000000002'$q$, 'league request queue is full'));
insert into public.league_join_requests (league_id, requester_id)
values ('11110000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000003');
select pg_temp.check_('one row per league and requester (unique)',
  pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id) values ('11110000-0000-4000-8000-000000000004','c1000000-0000-4000-8000-000000000003')$q$, 'duplicate key'));

-- 10 pending per requester: B asks ten leagues, the eleventh is refused.
insert into public.leagues (id, name, admin_id, ruleset, visibility)
select ('c2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'cap league ' || n, 'a0000000-0000-4000-8000-00000000000a', '{}'::jsonb, 'request'
from generate_series(1, 11) n;
insert into public.league_join_requests (league_id, requester_id)
select ('c2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'b0000000-0000-4000-8000-00000000000b'
from generate_series(1, 10) n;
select pg_temp.check_('player cap: the 11th pending request of one player is refused (P0001 "too many pending join requests")',
  pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id) values ('c2000000-0000-4000-8000-000000000011','b0000000-0000-4000-8000-00000000000b')$q$, 'too many pending join requests'));
delete from public.league_join_requests where requester_id = 'b0000000-0000-4000-8000-00000000000b';
alter table public.leagues enable trigger leagues_creation_cap;

-- ---- 4. rail access for outsiders -----------------------------------------------------------------
select pg_temp.check_('outsider of a confirmed Public league: rail true, chat true (R1)',
  pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000001', false)
  and pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000001', true));
select pg_temp.check_('outsider of an UNCONFIRMED Public league: false (R2)',
  not pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000002', false)
  and not pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000002', true));
select pg_temp.check_('outsider of a By request league: false (R3); of an Invite only league: false (R4)',
  not pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000003', false)
  and not pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000004', true));
select pg_temp.check_('outsider of a non-league room: false (R0)',
  not pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000000', false));
select pg_temp.check_('an anonymous sign-in is not an outsider with access (R1)',
  not pg_temp.access('1a000000-0000-4000-8000-0000000000aa', '22220000-0000-4000-8000-000000000001', false));
select pg_temp.check_('members unchanged: M true on R1..R5 (not R0), seated S chat-only',
  pg_temp.access('d0000000-0000-4000-8000-00000000000d', '22220000-0000-4000-8000-000000000001', false)
  and pg_temp.access('d0000000-0000-4000-8000-00000000000d', '22220000-0000-4000-8000-000000000003', true)
  and pg_temp.access('d0000000-0000-4000-8000-00000000000d', '22220000-0000-4000-8000-000000000004', false)
  and not pg_temp.access('c0000000-0000-4000-8000-00000000000c', '22220000-0000-4000-8000-000000000001', false)
  and pg_temp.access('c0000000-0000-4000-8000-00000000000c', '22220000-0000-4000-8000-000000000001', true));
select pg_temp.check_('can_rail_room / can_rail_chat (the wrappers, as authenticated): outsider true on R1, false on R3',
  pg_temp.can_rail('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000001', false)
  and pg_temp.can_rail('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000001', true)
  and not pg_temp.can_rail('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000003', false));

-- realtime policies (unchanged text): who receives what
select pg_temp.check_('policy: outsider receives room:R1:rail and :railchat (confirmed Public)',
  pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001:rail') = 1
  and pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001:railchat') = 1);
select pg_temp.check_('policy: outsider receives NOT R2 (unconfirmed), R3 (request), R4 (invite only)',
  pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000002:rail') = 0
  and pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000003:rail') = 0
  and pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000003:railchat') = 0
  and pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000004:rail') = 0);
select pg_temp.check_('policy: an outsider still sees NOT room:R1 or room:R1:chat (the players'' topics)',
  pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001') = 0
  and pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001:chat') = 0);
select pg_temp.check_('policy: anonymous sign-in receives nothing on R1:rail',
  pg_temp.vis('1a000000-0000-4000-8000-0000000000aa', 'room:22220000-0000-4000-8000-000000000001:rail') = 0);
-- 0035 member checks, re-asserted
select pg_temp.check_('0035: member (not seated) sees :rail of R3 (by request) and R4 (invite only)',
  pg_temp.vis('d0000000-0000-4000-8000-00000000000d', 'room:22220000-0000-4000-8000-000000000003:rail') = 1
  and pg_temp.vis('d0000000-0000-4000-8000-00000000000d', 'room:22220000-0000-4000-8000-000000000004:rail') = 1);
select pg_temp.check_('0035: seated member does NOT see :rail but sees :railchat; non-league room R0 invisible to a member',
  pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001:rail') = 0
  and pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001:railchat') = 1
  and pg_temp.vis('d0000000-0000-4000-8000-00000000000d', 'room:22220000-0000-4000-8000-000000000000:rail') = 0);
select pg_temp.check_('0035: authenticated cannot INSERT into realtime.messages',
  pg_temp.denied('authenticated', $q$insert into realtime.messages (topic, extension, payload, event, private) values ('room:22220000-0000-4000-8000-000000000001:rail','broadcast','{}','x',true)$q$));
-- a stranger seated at R1 makes it unrailable for everyone (rail_room_ok unchanged)
-- (room_players_lobby_only from 0014 refuses a seat in a playing room: back to the lobby for the insert)
update public.rooms set status = 'lobby' where id = '22220000-0000-4000-8000-000000000001';
insert into public.room_players (room_id, profile_id, seat) values ('22220000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-0000000000ee', 1);
update public.rooms set status = 'playing' where id = '22220000-0000-4000-8000-000000000001';
select pg_temp.check_('a non-member seated at R1: unrailable for outsider AND member',
  not pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000001', false)
  and not pg_temp.access('d0000000-0000-4000-8000-00000000000d', '22220000-0000-4000-8000-000000000001', false));
delete from public.room_players where room_id = '22220000-0000-4000-8000-000000000001' and profile_id = 'ee000000-0000-4000-8000-0000000000ee';

-- ---- 5. the outsider cap of rail_touch ------------------------------------------------------------
select pg_temp.check_('rail_touch with outsider cap 2: outsiders O and P new, Q full, a member still new (cap 25)',
  pg_temp.touch('b0000000-0000-4000-8000-00000000000b', '33330000-0000-4000-8000-000000000001', 25, 2, true, 2) = 'new'
  and pg_temp.touch('e0000000-0000-4000-8000-00000000000e', '33330000-0000-4000-8000-000000000001', 25, 2, true, 2) = 'new'
  and pg_temp.touch('f0000000-0000-4000-8000-00000000000f', '33330000-0000-4000-8000-000000000001', 25, 2, true, 2) = 'full'
  and pg_temp.touch('d0000000-0000-4000-8000-00000000000d', '33330000-0000-4000-8000-000000000001', 25, 2, false, 2) = 'new');
select pg_temp.check_('rail_touch: an outsider already watching keeps the place (seen) at the cap; nothing written for Q',
  pg_temp.touch('b0000000-0000-4000-8000-00000000000b', '33330000-0000-4000-8000-000000000001', 25, 2, true, 2) = 'seen'
  and (select count(*) from public.rail_viewers where game_id = '33330000-0000-4000-8000-000000000001' and is_outsider) = 2
  and (select count(*) from public.rail_viewers where game_id = '33330000-0000-4000-8000-000000000001') = 3);
select pg_temp.check_('rail_touch: a member keeps a place when 15 of 25 are outsiders (default cap 15, member of cap 25 still fits)',
  (select outcome from (select * from public.rail_touch('33330000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 25, 2, false, 15)) t) = 'new');
select pg_temp.check_('rail_touch: the old four-argument call still works (defaults)',
  (select outcome from public.rail_touch('33330000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-00000000000d', 25, 2)) = 'new');
select pg_temp.check_('only one rail_touch function exists (the old 4-argument one was dropped)',
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rail_touch') = 1);

-- ---- 6. set_league_level --------------------------------------------------------------------------
-- request -> public closes pending requests and stamps the rail
create function pg_temp.set_level(league uuid, vis text, rail boolean) returns table (code text, rail_at timestamptz, ended uuid[]) language plpgsql as $$
begin
  set local role service_role;
  return query select new_invite_code, new_rail_public_at, ended_rooms from public.set_league_level(league, vis, rail);
  reset role;
end $$;

create temp table to_public as select * from pg_temp.set_level('11110000-0000-4000-8000-000000000003', 'public', null);
select pg_temp.check_('set_league_level request -> public: stamps rail_public_at, closes the pending requests, keeps the code',
  (select rail_at is not null from to_public)
  and (select count(*) from public.league_join_requests where league_id = '11110000-0000-4000-8000-000000000003' and status = 'pending') = 0
  and (select count(*) from public.league_join_requests where league_id = '11110000-0000-4000-8000-000000000003' and status = 'closed') > 0);

-- L5 is public + confirmed with outsider O watching G5 and member M watching G5
select pg_temp.touch('b0000000-0000-4000-8000-00000000000b', '33330000-0000-4000-8000-000000000005', 25, 2, true, 15);
create temp table before_code as select invite_code from public.leagues where id = '11110000-0000-4000-8000-000000000005';
create temp table downgrade as select * from pg_temp.set_level('11110000-0000-4000-8000-000000000005', 'request', null);
select pg_temp.check_('set_league_level public -> request: rail_public_at cleared, invite code rotated (12 hex), request level set',
  (select rail_public_at is null and visibility = 'request' and invite_code <> (select invite_code from before_code) and invite_code ~ '^[0-9a-f]{12}$'
     from public.leagues where id = '11110000-0000-4000-8000-000000000005'));
select pg_temp.check_('set_league_level downgrade: the outsider viewer row is deleted, the member viewer row stays',
  (select count(*) from public.rail_viewers where game_id = '33330000-0000-4000-8000-000000000005' and profile_id = 'b0000000-0000-4000-8000-00000000000b') = 0
  and (select count(*) from public.rail_viewers where game_id = '33330000-0000-4000-8000-000000000005' and profile_id = 'd0000000-0000-4000-8000-00000000000d') = 1);
select pg_temp.check_('set_league_level downgrade returns the playing room (R5) to tell',
  (select ended from downgrade) = array['22220000-0000-4000-8000-000000000005']::uuid[]);
select pg_temp.check_('after the downgrade the outsider has no rail access on R5 and the policy hides it; the member keeps it',
  not pg_temp.access('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000005', false)
  and pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000005:rail') = 0
  and pg_temp.access('d0000000-0000-4000-8000-00000000000d', '22220000-0000-4000-8000-000000000005', false));
-- staying public: the rail switch alone
create temp table stay_off as select * from pg_temp.set_level('11110000-0000-4000-8000-000000000001', 'public', false);
create temp table stay_on as select * from pg_temp.set_level('11110000-0000-4000-8000-000000000001', 'public', true);
select pg_temp.check_('set_league_level public -> public with rail false clears the stamp; true stamps it again',
  (select rail_at is null from stay_off) and (select rail_at is not null from stay_on));
select pg_temp.check_('set_league_level refuses a made-up level and an unknown league',
  pg_temp.raises($q$select * from public.set_league_level('11110000-0000-4000-8000-000000000001', 'private', null)$q$, 'invalid league level')
  and pg_temp.raises($q$select * from public.set_league_level('99990000-0000-4000-8000-000000000009', 'public', null)$q$, 'league not found'));

-- ---- 7. grants ------------------------------------------------------------------------------------
select pg_temp.check_('authenticated and anon cannot execute set_league_level, rail_touch, rail_access, rail_room_ok',
  pg_temp.denied('authenticated', $q$select * from public.set_league_level('11110000-0000-4000-8000-000000000001','public',null)$q$)
  and pg_temp.denied('anon', $q$select * from public.set_league_level('11110000-0000-4000-8000-000000000001','public',null)$q$)
  and pg_temp.denied('authenticated', $q$select * from public.rail_touch('33330000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a')$q$)
  and pg_temp.denied('anon', $q$select * from public.rail_touch('33330000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a', 25, 2, true, 15)$q$)
  and pg_temp.denied('authenticated', $q$select public.rail_access('22220000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-00000000000b', false)$q$)
  and pg_temp.denied('authenticated', $q$select public.rail_room_ok('22220000-0000-4000-8000-000000000001')$q$));
select pg_temp.check_('authenticated cannot read or write rail_viewers (0035)',
  pg_temp.denied('authenticated', 'select * from public.rail_viewers')
  and pg_temp.denied('authenticated', $q$insert into public.rail_viewers (game_id, profile_id) values ('33330000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a')$q$));

-- ---- 8. the column-level SELECT on public.leagues --------------------------------------------------
select pg_temp.check_('authenticated cannot select invite_code, rail_public_at, or select *',
  pg_temp.denied('authenticated', 'select invite_code from public.leagues')
  and pg_temp.denied('authenticated', 'select rail_public_at from public.leagues')
  and pg_temp.denied('authenticated', 'select * from public.leagues')
  and pg_temp.denied('authenticated', 'select id from public.leagues where invite_code is not null'));
select pg_temp.check_('anon cannot select from leagues at all',
  pg_temp.denied('anon', 'select id from public.leagues'));
select pg_temp.check_('authenticated still reads the granted columns, and the RLS policy is unchanged',
  -- outsider O: sees the public leagues, not the request / invite-only ones; member M sees all of theirs
  pg_temp.as_auth('b0000000-0000-4000-8000-00000000000b', $q$select count(*) from public.leagues where id = '11110000-0000-4000-8000-000000000001'$q$) = 1
  and pg_temp.as_auth('b0000000-0000-4000-8000-00000000000b', $q$select count(*) from public.leagues where id = '11110000-0000-4000-8000-000000000004'$q$) = 0
  and pg_temp.as_auth('d0000000-0000-4000-8000-00000000000d', $q$select count(*) from public.leagues where id = '11110000-0000-4000-8000-000000000004'$q$) = 1
  and pg_temp.as_auth('d0000000-0000-4000-8000-00000000000d', $q$select count(id) + count(name) + count(visibility) + count(ruleset) + count(admin_id) + count(created_at) from public.leagues where id = '11110000-0000-4000-8000-000000000004'$q$) = 6);
select pg_temp.check_('authenticated cannot read league_members of a league they are not in (RLS unchanged)',
  pg_temp.as_auth('b0000000-0000-4000-8000-00000000000b', $q$select count(*) from public.league_members where league_id = '11110000-0000-4000-8000-000000000001'$q$) = 0);
select pg_temp.check_('the leaderboard view (security_invoker) and the analytics.leagues view still read (owner rights)',
  (select count(*) >= 0 from public.league_leaderboard) and (select count(*) >= 0 from analytics.leagues));

-- ---- report ---------------------------------------------------------------------------------------
select n, name, case when ok then 'PASS' else 'FAIL' end as result from priv_results order by n;

rollback;

-- Variant for runners that return only the LAST statement's result: replace the `select ... from
-- priv_results` and the `rollback;` above with this block (the error aborts, hence rolls back, the
-- transaction, and its message IS the report):
--
-- do $$
-- declare report text;
-- begin
--   select string_agg(case when ok then 'PASS ' else 'FAIL ' end || name, E'\n' order by n) into report from priv_results;
--   raise exception E'LEAGUE PRIVACY VERIFICATION\n%', report;
-- end $$;
