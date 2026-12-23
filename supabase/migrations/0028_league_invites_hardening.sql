-- DEV-587: harden league invitations. Re-runnable. Apply BEFORE deploying the code.
--
-- 1. via_email: set by the invite-by-email route. The inviter's views ignore these rows, so the
--    inviter cannot learn whether an address belongs to a player (account enumeration).
-- 2. counts_toward_cap: false for an invite from a friend (set by the route at insert time); such
--    invites do not count toward, and are not blocked by, the per-invitee cap.
-- 3. The trigger function league_invite_invitee_cap is replaced (same trigger name from 0027):
--    - pending invitations older than 30 days do not count (expiry by age, no cron);
--    - per invitee: at most 20 pending that count toward the cap, and a hard ceiling of 100 of any kind;
--    - per (inviter, invitee): at most 2 pending. A new by-email row counts all the inviter's pending
--      rows for that invitee; a new by-id row counts only the inviter's non-email rows, so an email
--      invite never changes what a by-id invite answers.
--    All counts run under the per-invitee advisory lock (two concurrent inserts could both count 19).
--
-- The TypeScript copy of the numbers is src/lib/leagues/limits.ts (a test keeps them equal):
--   INVITE_EXPIRY_DAYS = 30
--   MAX_PENDING_INVITES_PER_INVITEE = 20
--   MAX_PENDING_INVITES_HARD_CEILING = 100
--   MAX_PENDING_PER_INVITER_PER_INVITEE = 2

alter table public.league_invites add column if not exists via_email boolean not null default false;
alter table public.league_invites add column if not exists counts_toward_cap boolean not null default true;

create or replace function public.league_invite_invitee_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - interval '30 days';
begin
  if new.status <> 'pending' then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('league_invites_invitee:' || new.invitee_id::text, 0));

  -- Hard ceiling, whatever the flags.
  if (select count(*) from public.league_invites
      where invitee_id = new.invitee_id and status = 'pending' and created_at >= cutoff
        and id <> new.id) >= 100 then
    raise exception 'too many pending invitations' using errcode = 'P0001';
  end if;

  -- Cap for invites that count (everything except an invite from a friend).
  if new.counts_toward_cap and (select count(*) from public.league_invites
      where invitee_id = new.invitee_id and status = 'pending' and counts_toward_cap
        and created_at >= cutoff and id <> new.id) >= 20 then
    raise exception 'too many pending invitations' using errcode = 'P0001';
  end if;

  -- Per inviter and invitee.
  if new.via_email then
    if (select count(*) from public.league_invites
        where invitee_id = new.invitee_id and inviter_id = new.inviter_id and status = 'pending'
          and created_at >= cutoff and id <> new.id) >= 2 then
      raise exception 'too many pending invitations from one inviter' using errcode = 'P0001';
    end if;
  else
    if (select count(*) from public.league_invites
        where invitee_id = new.invitee_id and inviter_id = new.inviter_id and status = 'pending'
          and not via_email and created_at >= cutoff and id <> new.id) >= 2 then
      raise exception 'too many pending invitations from one inviter' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.league_invite_invitee_cap() from public, anon, authenticated;

drop trigger if exists league_invites_invitee_cap on public.league_invites;
create trigger league_invites_invitee_cap
  before insert or update of status on public.league_invites
  for each row execute function public.league_invite_invitee_cap();
