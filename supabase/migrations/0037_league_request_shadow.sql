-- League join requests: shadow rows (follow-up to 0036; 0036 is already applied and is not edited).
--
-- Why: when the requester and the league admin have a block between them, POST /requests answers
-- like a normal request ("requested") but used to store nothing. The requester's own views then
-- showed no request while an unblocked requester saw "Requested": an oracle for the block. A blocked
-- request is now STORED with shadow = true:
--   * every REQUESTER-facing view treats it like any pending request (Requested, Withdraw, cooldown,
--     expiry, the per-requester cap, closing on a level change);
--   * every ADMIN-facing read and action ignores it (queue, counts, accept/decline by id, the
--     per-league cap below);
--   * when the block is later removed the row STAYS shadow (a revival keeps the flag), so nothing leaks.
--
-- Cap rule (replaces the body of league_join_request_caps from 0036; the trigger itself is unchanged):
--   per league    counts only NON-shadow pending rows, and is enforced for every new or revived
--                 pending row INCLUDING a shadow one (so a blocked requester gets the same
--                 "queue is full" answer as anyone else, but shadow rows never fill the queue)
--   per requester counts ALL pending rows, shadow or not
-- Numbers are unchanged (MAX_PENDING_REQUESTS_PER_LEAGUE = 50, MAX_PENDING_REQUESTS_PER_PLAYER = 10,
-- REQUEST_EXPIRY_DAYS = 30; src/lib/leagues/limits.ts, kept equal by privacyLimitsMigration.test.ts).
--
-- Additive and re-runnable. Deploy order: migration first, then code. Old code never reads or writes
-- the column (it defaults to false), so the migration changes nothing on its own.
-- Down script: comment block at the end.

alter table public.league_join_requests add column if not exists shadow boolean not null default false;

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
      and not r.shadow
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

-- ---------------------------------------------------------------------------------------------
-- DOWN SCRIPT (not run by the migration; roll the code back first):
--
--   -- restore the 0036 body of league_join_request_caps (re-run that `create or replace function`
--   -- statement from 0036_league_privacy.sql), then:
--   alter table public.league_join_requests drop column if exists shadow;
-- ---------------------------------------------------------------------------------------------
