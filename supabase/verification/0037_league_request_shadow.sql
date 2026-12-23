-- Verification of migration 0037 (shadow join requests): the column, the cap rule (the league cap
-- counts only non-shadow rows but is enforced for every new or revived pending row, shadow ones
-- included; the per-requester cap counts all rows), closing on a level change, and that the table
-- is still server-only. Run it AFTER 0037 (and 0036) are applied, through the Management API or psql
-- as the postgres role. One transaction that ends in ROLLBACK. Output: PASS / FAIL per check.
-- If your runner returns only the LAST statement's result, use the variant at the very bottom.

begin;

alter table public.leagues disable trigger leagues_creation_cap;

insert into auth.users (id, email)
select ('d1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'shadow-' || n || '@example.test'
from generate_series(0, 120) n;

-- n = 0 is the admin of every league below
insert into public.leagues (id, name, admin_id, ruleset, visibility)
select ('d2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'shadow league ' || n,
       'd1000000-0000-4000-8000-000000000000', '{}'::jsonb, 'request'
from generate_series(1, 14) n;

create temp table shadow_results (n serial, name text, ok boolean);
create function pg_temp.check_(label text, ok boolean) returns void language sql as $$
  insert into shadow_results (name, ok) values (label, coalesce(ok, false));
$$;
create function pg_temp.raises(stmt text, frag text) returns boolean language plpgsql as $$
begin
  execute stmt;
  return false;
exception when others then
  return sqlerrm like '%' || frag || '%';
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

-- ---- 1. the column --------------------------------------------------------------------------------
select pg_temp.check_('shadow column exists, boolean, not null, default false',
  exists (select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'league_join_requests' and column_name = 'shadow'
             and data_type = 'boolean' and is_nullable = 'NO' and column_default = 'false'));
select pg_temp.check_('authenticated and anon still cannot read league_join_requests (incl. shadow)',
  pg_temp.denied('authenticated', 'select shadow from public.league_join_requests')
  and pg_temp.denied('anon', 'select shadow from public.league_join_requests'));

-- ---- 2. the league cap counts only non-shadow rows ------------------------------------------------
-- league 1: 50 NON-shadow pending (requesters 1..50)
insert into public.league_join_requests (league_id, requester_id)
select 'd2000000-0000-4000-8000-000000000001', ('d1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
from generate_series(1, 50) n;
select pg_temp.check_('league cap: a 51st NON-shadow request is refused',
  pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id) values ('d2000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000051')$q$, 'league request queue is full'));
select pg_temp.check_('league cap: a SHADOW request on a full league is refused too (same answer, no oracle)',
  pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id, shadow) values ('d2000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000051', true)$q$, 'league request queue is full'));

-- league 2: 60 SHADOW pending do not fill the queue (the per-league cap would be 50 if they counted)
insert into public.league_join_requests (league_id, requester_id, shadow)
select 'd2000000-0000-4000-8000-000000000002', ('d1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, true
from generate_series(51, 110) n;
select pg_temp.check_('league cap: 60 shadow rows were accepted (they are not counted against the queue)',
  (select count(*) from public.league_join_requests where league_id = 'd2000000-0000-4000-8000-000000000002' and shadow) = 60);
select pg_temp.check_('league cap: a normal request still fits next to 60 shadow rows',
  not pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id) values ('d2000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000111')$q$, 'zzzz'));

-- ---- 3. the requester cap counts every pending row, shadow or not ---------------------------------
-- requester 120 asks leagues 3..12: five normal, five shadow (10 pending), the 11th is refused either way
insert into public.league_join_requests (league_id, requester_id, shadow)
select ('d2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'd1000000-0000-4000-8000-000000000120', n > 7
from generate_series(3, 12) n;
select pg_temp.check_('requester cap: the 11th pending request is refused when it is normal',
  pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id) values ('d2000000-0000-4000-8000-000000000013','d1000000-0000-4000-8000-000000000120')$q$, 'too many pending join requests'));
select pg_temp.check_('requester cap: ... and when it is shadow (shadow rows count for the requester)',
  pg_temp.raises($q$insert into public.league_join_requests (league_id, requester_id, shadow) values ('d2000000-0000-4000-8000-000000000013','d1000000-0000-4000-8000-000000000120', true)$q$, 'too many pending join requests'));

-- ---- 4. a revival keeps the same rules ------------------------------------------------------------
update public.league_join_requests set status = 'withdrawn'
where league_id = 'd2000000-0000-4000-8000-000000000001' and requester_id = 'd1000000-0000-4000-8000-000000000001';
insert into public.league_join_requests (league_id, requester_id, shadow)
values ('d2000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000051', false);
select pg_temp.check_('revival: a withdrawn shadow-or-normal row set back to pending on a full league is refused',
  pg_temp.raises($q$update public.league_join_requests set status = 'pending', shadow = true, created_at = now() where league_id = 'd2000000-0000-4000-8000-000000000001' and requester_id = 'd1000000-0000-4000-8000-000000000001'$q$, 'league request queue is full'));

-- ---- 5. a level change closes shadow rows like normal ones ----------------------------------------
create function pg_temp.set_level(league uuid, vis text) returns void language plpgsql as $$
begin
  set local role service_role;
  perform * from public.set_league_level(league, vis, null);
  reset role;
end $$;
select pg_temp.set_level('d2000000-0000-4000-8000-000000000002', 'invite_only');
select pg_temp.check_('set_league_level request -> invite_only closes pending rows, shadow ones included',
  (select count(*) from public.league_join_requests where league_id = 'd2000000-0000-4000-8000-000000000002' and status = 'pending') = 0
  and (select count(*) from public.league_join_requests where league_id = 'd2000000-0000-4000-8000-000000000002' and status = 'closed' and shadow) = 60);

-- ---- report ---------------------------------------------------------------------------------------
select n, name, case when ok then 'PASS' else 'FAIL' end as result from shadow_results order by n;

rollback;

-- Variant for runners that return only the LAST statement's result: replace the `select ... from
-- shadow_results` and the `rollback;` above with this block:
--
-- do $$
-- declare report text;
-- begin
--   select string_agg(case when ok then 'PASS ' else 'FAIL ' end || name, E'\n' order by n) into report from shadow_results;
--   raise exception E'SHADOW REQUEST VERIFICATION\n%', report;
-- end $$;
