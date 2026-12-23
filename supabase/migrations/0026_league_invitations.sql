-- DEV-585: league invitations and size caps. Re-runnable. Apply BEFORE deploying the code.
--
-- league_invites is server-only like follows (0025): RLS on, NO policies, no grants for the browser
-- roles; only the service role (our routes) reads or writes it. profiles is readable by every
-- signed-in player, so nothing about invitations lives there. Account deletion needs nothing extra
-- (delete_account in 0019): all three foreign keys cascade.
--
-- Caps (the TypeScript copy is src/lib/leagues/limits.ts; a test keeps them equal):
--   MAX_LEAGUE_MEMBERS = 100        members per league
--   MAX_LEAGUE_MEMBERSHIPS = 25     league memberships per player
--   MAX_LEAGUES_CREATED = 10        leagues created (admin_id) per player
--   MAX_PENDING_INVITES_PER_LEAGUE = 50 is a route cap only (no trigger)

create table if not exists public.league_invites (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (league_id, invitee_id),
  check (inviter_id <> invitee_id)
);

create index if not exists league_invites_invitee_idx on public.league_invites (invitee_id, status);
create index if not exists league_invites_league_idx on public.league_invites (league_id, status);

alter table public.league_invites enable row level security;
revoke all on table public.league_invites from anon, authenticated;

-- Member caps. One function for both limits on league_members: the league lock is always taken
-- first and the player lock second, so two concurrent inserts cannot deadlock. The locks serialise
-- concurrent joins (two inserts could both count 99 under READ COMMITTED); released at commit.
create or replace function public.league_member_caps()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('league_members:' || new.league_id::text, 0));
  if (select count(*) from public.league_members where league_id = new.league_id) >= 100 then
    raise exception 'league is full' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('league_memberships:' || new.profile_id::text, 0));
  if (select count(*) from public.league_members where profile_id = new.profile_id) >= 25 then
    raise exception 'too many league memberships' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.league_member_caps() from public, anon, authenticated;

drop trigger if exists league_members_caps on public.league_members;
create trigger league_members_caps
  before insert on public.league_members
  for each row execute function public.league_member_caps();

-- At most 10 leagues created per player.
create or replace function public.league_creation_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.admin_id is null then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('leagues_created:' || new.admin_id::text, 0));
  if (select count(*) from public.leagues where admin_id = new.admin_id) >= 10 then
    raise exception 'too many leagues created' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.league_creation_cap() from public, anon, authenticated;

drop trigger if exists leagues_creation_cap on public.leagues;
create trigger leagues_creation_cap
  before insert on public.leagues
  for each row execute function public.league_creation_cap();
