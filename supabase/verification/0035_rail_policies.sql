-- Verification of migration 0035 (league rail): realtime policies, the rule functions, grants.
-- NOT a migration: run it AFTER 0035 is applied, through the Management API
-- (POST /v1/projects/<ref>/database/query) or psql as the postgres role. Everything happens inside
-- one transaction that ends in ROLLBACK, so no row, user or message survives.
--
-- Output: one row per check, `PASS` or `FAIL` (the select just before the rollback). If your runner
-- returns only the result of the LAST statement, use the variant at the very bottom instead (it
-- raises the report as an error, which also aborts and rolls back the transaction).
--
-- How the realtime policy is exercised: `realtime.topic()` reads the setting `realtime.topic`, and
-- the policies read auth.uid() from the jwt claims. pg_temp.vis() sets both, switches to the role
-- `authenticated` (what Realtime uses), counts the messages it may select, and switches back.
-- Rows are inserted into realtime.messages as postgres first (needs today's partition, which
-- Realtime creates; if the insert fails, the partition is missing, run again after a first
-- subscribe on the project).

begin;

-- ---- fixtures -------------------------------------------------------------------------------------
-- A  league member, not seated          B  not a member
-- C  member, seated in R1 R2 R3         D  member, seated in R1 R3
-- E  NOT a member, seated in R2         (R2 therefore is not railable)
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'rail-a@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'rail-b@example.test'),
  ('c0000000-0000-4000-8000-00000000000c', 'rail-c@example.test'),
  ('d0000000-0000-4000-8000-00000000000d', 'rail-d@example.test'),
  ('e0000000-0000-4000-8000-00000000000e', 'rail-e@example.test');

insert into public.leagues (id, name, admin_id, ruleset)
values ('11110000-0000-4000-8000-000000000001', 'rail test league', 'a0000000-0000-4000-8000-00000000000a', '{}'::jsonb);
insert into public.league_members (league_id, profile_id, role) values
  ('11110000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'admin'),
  ('11110000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c', 'member'),
  ('11110000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-00000000000d', 'member');

-- R1 railable. R2 has a non-member seated. R3 rail off. R4 not a league room.
insert into public.rooms (id, host_id, league_id, status, ruleset, rail_enabled) values
  ('22220000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000001', 'lobby', '{}'::jsonb, true),
  ('22220000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000001', 'lobby', '{}'::jsonb, true),
  ('22220000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000c', '11110000-0000-4000-8000-000000000001', 'lobby', '{}'::jsonb, false),
  ('22220000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000c', null, 'lobby', '{}'::jsonb, true);
insert into public.room_players (room_id, profile_id, seat) values
  ('22220000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c', 0),
  ('22220000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-00000000000d', 1),
  ('22220000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000c', 0),
  ('22220000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-00000000000e', 1),
  ('22220000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000c', 0),
  ('22220000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-00000000000d', 1),
  ('22220000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-00000000000c', 0),
  ('22220000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-00000000000d', 1);
update public.rooms set status = 'playing' where id::text like '22220000-0000-4000-8000-00000000000%';

insert into public.games (id, room_id, seed, ruleset, state) values
  ('33330000-0000-4000-8000-000000000001', '22220000-0000-4000-8000-000000000001', 's', '{}'::jsonb, '{}'::jsonb),
  ('33330000-0000-4000-8000-000000000002', '22220000-0000-4000-8000-000000000002', 's', '{}'::jsonb, '{}'::jsonb),
  ('33330000-0000-4000-8000-000000000003', '22220000-0000-4000-8000-000000000003', 's', '{}'::jsonb, '{}'::jsonb);

-- one message per topic of interest (the policies read the SETTING, the rows just have to exist)
insert into realtime.messages (topic, extension, payload, event, private)
select t, 'broadcast', '{}'::jsonb, 'x', true
from unnest(array[
  'room:22220000-0000-4000-8000-000000000001:rail',
  'room:22220000-0000-4000-8000-000000000001:railchat',
  'room:22220000-0000-4000-8000-000000000001',
  'room:22220000-0000-4000-8000-000000000001:chat',
  'room:22220000-0000-4000-8000-000000000001:u:c0000000-0000-4000-8000-00000000000c',
  'room:22220000-0000-4000-8000-000000000001:u:d0000000-0000-4000-8000-00000000000d',
  'room:22220000-0000-4000-8000-000000000002:rail',
  'room:22220000-0000-4000-8000-000000000002:railchat',
  'room:22220000-0000-4000-8000-000000000003:rail',
  'room:22220000-0000-4000-8000-000000000003:railchat',
  'room:22220000-0000-4000-8000-000000000004:rail',
  'room:22220000-0000-4000-8000-000000000004:railchat',
  'room:xyz:rail',
  'ROOM:22220000-0000-4000-8000-000000000001:rail'
]) as t;

-- ---- helpers --------------------------------------------------------------------------------------
create temp table rail_results (n serial, name text, ok boolean);

-- how many realtime messages may `uid` select when subscribed to `topic`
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

-- true when running `stmt` as `rolename` is refused with insufficient_privilege (42501)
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

create function pg_temp.check_(label text, ok boolean) returns void language sql as $$
  insert into rail_results (name, ok) values (label, coalesce(ok, false));
$$;

-- ---- the rail topic -------------------------------------------------------------------------------
select pg_temp.check_('member (not seated) sees room:R1:rail',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000001:rail') = 1);
select pg_temp.check_('non-member does NOT see room:R1:rail',
  pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001:rail') = 0);
select pg_temp.check_('seated member does NOT see room:R1:rail (players use their own view)',
  pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001:rail') = 0);
select pg_temp.check_('member does NOT see :rail of a room with a non-member seated (R2)',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000002:rail') = 0);
select pg_temp.check_('member does NOT see :rail when rail_enabled = false (R3)',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000003:rail') = 0);
select pg_temp.check_('member does NOT see :rail of a non-league room (R4)',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000004:rail') = 0);
select pg_temp.check_('malformed / upper-case topics match nothing and raise no error',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:xyz:rail') = 0
  and pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'ROOM:22220000-0000-4000-8000-000000000001:rail') = 0);

-- ---- rail chat ------------------------------------------------------------------------------------
select pg_temp.check_('member sees room:R1:railchat',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000001:railchat') = 1);
select pg_temp.check_('seated player sees room:R1:railchat (opt-in is client side)',
  pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001:railchat') = 1);
select pg_temp.check_('non-member does NOT see room:R1:railchat',
  pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001:railchat') = 0);
select pg_temp.check_('member does NOT see :railchat of R2 (non-member seated), R3 (rail off), R4 (no league)',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000002:railchat') = 0
  and pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000003:railchat') = 0
  and pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000004:railchat') = 0);

-- ---- nothing existing widened ---------------------------------------------------------------------
select pg_temp.check_('railer sees NOT room:R1, room:R1:chat, nor any :u: topic',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000001') = 0
  and pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000001:chat') = 0
  and pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000001:u:c0000000-0000-4000-8000-00000000000c') = 0);
select pg_temp.check_('non-member sees NOT room:R1 or room:R1:chat',
  pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001') = 0
  and pg_temp.vis('b0000000-0000-4000-8000-00000000000b', 'room:22220000-0000-4000-8000-000000000001:chat') = 0);
select pg_temp.check_('seated player still sees room:R1 and room:R1:chat and OWN :u: topic (as before)',
  pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001') = 1
  and pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001:chat') = 1
  and pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001:u:c0000000-0000-4000-8000-00000000000c') = 1);
select pg_temp.check_('seated player does NOT see another player''s :u: topic',
  pg_temp.vis('c0000000-0000-4000-8000-00000000000c', 'room:22220000-0000-4000-8000-000000000001:u:d0000000-0000-4000-8000-00000000000d') = 0
  and pg_temp.vis('d0000000-0000-4000-8000-00000000000d', 'room:22220000-0000-4000-8000-000000000001:u:c0000000-0000-4000-8000-00000000000c') = 0);

-- ---- room state changes ---------------------------------------------------------------------------
update public.rooms set status = 'lobby' where id = '22220000-0000-4000-8000-000000000001';
select pg_temp.check_('member does NOT see :rail once the room is back in the lobby (game over)',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000001:rail') = 0);
update public.rooms set status = 'playing' where id = '22220000-0000-4000-8000-000000000001';
select pg_temp.check_('member sees :rail again when playing',
  pg_temp.vis('a0000000-0000-4000-8000-00000000000a', 'room:22220000-0000-4000-8000-000000000001:rail') = 1);

-- ---- grants: what a browser role can and cannot do -------------------------------------------------
select pg_temp.check_('authenticated cannot read rail_viewers',
  pg_temp.denied('authenticated', 'select * from public.rail_viewers'));
select pg_temp.check_('anon cannot read rail_viewers',
  pg_temp.denied('anon', 'select * from public.rail_viewers'));
select pg_temp.check_('authenticated cannot write rail_viewers',
  pg_temp.denied('authenticated', $q$insert into public.rail_viewers (game_id, profile_id) values ('33330000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a')$q$));
select pg_temp.check_('authenticated cannot execute rail_touch',
  pg_temp.denied('authenticated', $q$select * from public.rail_touch('33330000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a')$q$));
select pg_temp.check_('anon cannot execute rail_touch',
  pg_temp.denied('anon', $q$select * from public.rail_touch('33330000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a')$q$));
select pg_temp.check_('authenticated cannot execute rail_count, rail_live, rail_access, rail_room_ok',
  pg_temp.denied('authenticated', $q$select * from public.rail_count(array['33330000-0000-4000-8000-000000000001']::uuid[])$q$)
  and pg_temp.denied('authenticated', $q$select * from public.rail_live('11110000-0000-4000-8000-000000000001')$q$)
  and pg_temp.denied('authenticated', $q$select public.rail_access('22220000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a', false)$q$)
  and pg_temp.denied('authenticated', $q$select public.rail_room_ok('22220000-0000-4000-8000-000000000001')$q$));
select pg_temp.check_('authenticated cannot INSERT into realtime.messages (browsers never publish)',
  pg_temp.denied('authenticated', $q$insert into realtime.messages (topic, extension, payload, event, private) values ('room:22220000-0000-4000-8000-000000000001:rail','broadcast','{}','x',true)$q$));
-- can_rail_room / can_rail_chat are executable by authenticated and answer ONLY about the caller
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
select pg_temp.check_('can_rail_room: member true, non-member false, seated false, unknown room false',
  pg_temp.can_rail('a0000000-0000-4000-8000-00000000000a', '22220000-0000-4000-8000-000000000001', false)
  and not pg_temp.can_rail('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000001', false)
  and not pg_temp.can_rail('c0000000-0000-4000-8000-00000000000c', '22220000-0000-4000-8000-000000000001', false)
  and not pg_temp.can_rail('a0000000-0000-4000-8000-00000000000a', '99990000-0000-4000-8000-000000000009', false));
select pg_temp.check_('can_rail_chat: member true, seated true, non-member false',
  pg_temp.can_rail('a0000000-0000-4000-8000-00000000000a', '22220000-0000-4000-8000-000000000001', true)
  and pg_temp.can_rail('c0000000-0000-4000-8000-00000000000c', '22220000-0000-4000-8000-000000000001', true)
  and not pg_temp.can_rail('b0000000-0000-4000-8000-00000000000b', '22220000-0000-4000-8000-000000000001', true));

-- ---- the service-role functions -------------------------------------------------------------------
create function pg_temp.touch(uid uuid, game uuid, cap int, per int) returns text language plpgsql as $$
declare v text;
begin
  set local role service_role;
  select outcome into v from public.rail_touch(game, uid, cap, per);
  reset role;
  return v;
end $$;

select pg_temp.check_('rail_touch: first viewer new, same viewer seen',
  pg_temp.touch('a0000000-0000-4000-8000-00000000000a', '33330000-0000-4000-8000-000000000001', 25, 2) = 'new'
  and pg_temp.touch('a0000000-0000-4000-8000-00000000000a', '33330000-0000-4000-8000-000000000001', 25, 2) = 'seen');
select pg_temp.check_('rail_touch: game cap (cap 1) answers full to the second viewer, nothing written',
  pg_temp.touch('b0000000-0000-4000-8000-00000000000b', '33330000-0000-4000-8000-000000000001', 1, 2) = 'full'
  and (select count(*) from public.rail_viewers where game_id = '33330000-0000-4000-8000-000000000001') = 1);
select pg_temp.check_('rail_touch: per-viewer cap (1) answers busy for a second game',
  pg_temp.touch('a0000000-0000-4000-8000-00000000000a', '33330000-0000-4000-8000-000000000003', 25, 1) = 'busy');
-- a viewer not seen for 60 s no longer counts and frees the place
update public.rail_viewers set seen_at = now() - interval '2 minutes'
where game_id = '33330000-0000-4000-8000-000000000001' and profile_id = 'a0000000-0000-4000-8000-00000000000a';
select pg_temp.check_('rail_touch: a stale row (> 60 s) frees the place (cap 1 now admits B)',
  pg_temp.touch('b0000000-0000-4000-8000-00000000000b', '33330000-0000-4000-8000-000000000001', 1, 2) = 'new'
  and (select count(*) from public.rail_viewers where game_id = '33330000-0000-4000-8000-000000000001') = 1);

create function pg_temp.count_of(game uuid) returns integer language plpgsql as $$
declare v integer;
begin
  set local role service_role;
  select coalesce(max(watchers), 0) into v from public.rail_count(array[game]);
  reset role;
  return v;
end $$;
select pg_temp.check_('rail_count counts live viewers only',
  pg_temp.count_of('33330000-0000-4000-8000-000000000001') = 1
  and pg_temp.count_of('33330000-0000-4000-8000-000000000002') = 0);

create function pg_temp.live_games() returns uuid[] language plpgsql as $$
declare v uuid[];
begin
  set local role service_role;
  select coalesce(array_agg(game_id), '{}') into v from public.rail_live('11110000-0000-4000-8000-000000000001');
  reset role;
  return v;
end $$;
select pg_temp.check_('rail_live lists only G1 (R2 has a non-member, R3 rail off, R4 no league)',
  pg_temp.live_games() = array['33330000-0000-4000-8000-000000000001']::uuid[]);

-- deleting a game or a profile removes the viewer rows (cascade)
delete from public.games where id = '33330000-0000-4000-8000-000000000001';
select pg_temp.check_('viewer rows cascade with the game',
  (select count(*) from public.rail_viewers where game_id = '33330000-0000-4000-8000-000000000001') = 0);

-- ---- report ---------------------------------------------------------------------------------------
select n, name, case when ok then 'PASS' else 'FAIL' end as result from rail_results order by n;

rollback;

-- Variant for runners that return only the LAST statement's result: replace the `select ... from
-- rail_results` and the `rollback;` above with this block (the error aborts, hence rolls back, the
-- transaction, and its message IS the report):
--
-- do $$
-- declare report text;
-- begin
--   select string_agg(case when ok then 'PASS ' else 'FAIL ' end || name, E'\n' order by n) into report from rail_results;
--   raise exception E'RAIL POLICY VERIFICATION\n%', report;
-- end $$;
