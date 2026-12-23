-- DEV-595: journey progress saved to the account. Re-runnable. Apply BEFORE deploying the code that
-- uses the table.
--
-- Server-only like follows (0025), profile_invites (0024) and player_blocks (0032): profiles is readable
-- by every signed-in player, so journey progress must never be a column there. Row level security on,
-- NO policies, no grants for the browser roles. Only the service role (our route) reads or writes it,
-- and a player only ever reaches their own rows through GET/POST /api/journey/progress.
-- Account deletion needs nothing extra: the foreign key cascades from profiles, which the auth user
-- deletion (and delete_account, 0015) removes.
--
-- One row per level a player has beaten: the best star, when the star last went up, and when the level
-- was first beaten. Journey games run on the device, so the server cannot verify a win; the route
-- applies sanity rules (src/lib/journey/serverRules.ts). The trigger below is the last line: whatever a
-- writer sends, a star never goes down and the first-win time never changes.

create table if not exists public.journey_progress (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  level smallint not null check (level between 1 and 10),
  star smallint not null check (star between 0 and 3),
  updated_at timestamptz not null default now(),
  first_won_at timestamptz not null default now(),
  primary key (profile_id, level)
);

alter table public.journey_progress enable row level security;
revoke all on table public.journey_progress from anon, authenticated;

create or replace function public.journey_progress_keep_best()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Stars only go up. A write at or below the stored star changes nothing at all (updated_at included).
  if new.star <= old.star then
    return old;
  end if;
  new.first_won_at := old.first_won_at;
  return new;
end;
$$;

revoke all on function public.journey_progress_keep_best() from public, anon, authenticated;

drop trigger if exists journey_progress_keep_best on public.journey_progress;
create trigger journey_progress_keep_best
  before update on public.journey_progress
  for each row execute function public.journey_progress_keep_best();
