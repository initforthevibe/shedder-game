-- DEV-586: invite a league member by player name or email address. Re-runnable. Apply BEFORE deploying the code.
--
-- 1. profile_id_by_email: the ONLY way the app turns an email address into a player id. Server-side
--    only (service role); never exposed to the browser roles, so no address is ever readable by
--    another player. Only confirmed accounts match. Same pattern as delete_account (0019).
-- 2. Flood protection: any member may now invite any player, so one player may hold at most
--    20 pending invitations across all leagues. A trigger enforces it under an advisory lock (two
--    concurrent inserts could both count 19). The TypeScript copy is src/lib/leagues/limits.ts
--    (MAX_PENDING_INVITES_PER_INVITEE = 20); a test keeps them equal.

create or replace function public.profile_id_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  where lower(u.email) = lower(p_email)
    and u.email_confirmed_at is not null
  limit 1;
$$;

revoke all on function public.profile_id_by_email(text) from public, anon, authenticated;
grant execute on function public.profile_id_by_email(text) to service_role;

create or replace function public.league_invite_invitee_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'pending' then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('league_invites_invitee:' || new.invitee_id::text, 0));
  if (select count(*) from public.league_invites
      where invitee_id = new.invitee_id and status = 'pending' and id <> new.id) >= 20 then
    raise exception 'too many pending invitations' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.league_invite_invitee_cap() from public, anon, authenticated;

drop trigger if exists league_invites_invitee_cap on public.league_invites;
create trigger league_invites_invitee_cap
  before insert or update of status on public.league_invites
  for each row execute function public.league_invite_invitee_cap();
