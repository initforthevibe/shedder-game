-- DEV-677: how many practice and journey games a signed-in player finishes per day. Those games are
-- played on the device, so nothing else records them. A server-only table (the follows pattern):
-- row level security on, NO policies, no grants for the browser roles; only the service role (our
-- route) reads or writes it. Account deletion needs nothing extra: the foreign key cascades.
-- Counts only: no game, ruleset, result or place. Re-runnable. Apply BEFORE deploying the code.

create table if not exists public.play_activity (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  mode text not null check (mode in ('practice', 'journey')),
  games integer not null default 0 check (games >= 0),
  updated_at timestamptz not null default now(),
  primary key (profile_id, day, mode)
);

create index if not exists play_activity_day_idx on public.play_activity (day);

alter table public.play_activity enable row level security;
revoke all on table public.play_activity from anon, authenticated;

-- Adds one finished game to today's row (the day in Europe/Amsterdam, like achievements). The count
-- stops at 500 a day, so a script cannot inflate it without bound.
create or replace function public.bump_play_activity(p_profile uuid, p_mode text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_mode not in ('practice', 'journey') then
    raise exception 'bad mode';
  end if;
  insert into public.play_activity (profile_id, day, mode, games)
  values (p_profile, (now() at time zone 'Europe/Amsterdam')::date, p_mode, 1)
  on conflict (profile_id, day, mode)
  do update set games = least(public.play_activity.games + 1, 500), updated_at = now();
end;
$$;

revoke all on function public.bump_play_activity(uuid, text) from public, anon, authenticated;
grant execute on function public.bump_play_activity(uuid, text) to service_role;
