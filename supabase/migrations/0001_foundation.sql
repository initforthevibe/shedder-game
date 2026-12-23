create extension if not exists pgcrypto with schema extensions;

-- profiles: one per auth user, auto-created by trigger
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  avatar text not null default '🂠' check (char_length(avatar) <= 8),
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(new.email, '@', 1)
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- leagues
create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  visibility text not null default 'invite_only' check (visibility in ('invite_only', 'public')),
  invite_code text not null unique default encode(gen_random_bytes(6), 'hex'),
  admin_id uuid not null references public.profiles (id),
  ruleset jsonb not null, -- RuleConfig shape, validated by the server
  created_at timestamptz not null default now()
);

create table public.league_members (
  league_id uuid not null references public.leagues (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (league_id, profile_id)
);

-- rooms
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(encode(gen_random_bytes(3), 'hex')),
  host_id uuid not null references public.profiles (id),
  league_id uuid references public.leagues (id) on delete set null,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  ruleset jsonb not null,
  created_at timestamptz not null default now()
);

create table public.room_players (
  room_id uuid not null references public.rooms (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  seat int not null,
  connected boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key (room_id, profile_id),
  unique (room_id, seat)
);

-- games: authoritative state + event-sourced action log
create table public.games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  seed text not null,
  ruleset jsonb not null,
  state jsonb not null,        -- full GameState snapshot (server-only via RLS)
  actions jsonb not null default '[]'::jsonb, -- append-only action log
  version int not null default 0,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index games_room_idx on public.games (room_id, created_at desc);

create table public.game_results (
  game_id uuid not null references public.games (id) on delete cascade,
  profile_id uuid not null references public.profiles (id),
  league_id uuid references public.leagues (id) on delete set null,
  position int not null,
  points int not null,
  was_shithead boolean not null,
  finished_at timestamptz not null default now(),
  primary key (game_id, profile_id)
);
create index game_results_league_time_idx on public.game_results (league_id, finished_at);

-- leaderboard view: monthly/yearly buckets fall out of GROUP BY at query time
create view public.league_leaderboard
with (security_invoker = on) as
select
  league_id,
  profile_id,
  date_trunc('month', finished_at) as month,
  date_trunc('year', finished_at) as year,
  count(*)::int as games,
  sum(points)::int as points,
  count(*) filter (where position = 1)::int as wins,
  count(*) filter (where was_shithead)::int as shithead_count
from public.game_results
where league_id is not null
group by league_id, profile_id, date_trunc('month', finished_at), date_trunc('year', finished_at);

-- ===== Row Level Security =====
alter table public.profiles enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.games enable row level security;
alter table public.game_results enable row level security;

-- profiles: readable by any signed-in user (names/avatars are public in-game); self-update only
create policy "profiles are readable" on public.profiles
  for select to authenticated using (true);
create policy "update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- leagues: public ones readable by all; private ones by members; create as yourself
create policy "read public or own leagues" on public.leagues
  for select to authenticated using (
    visibility = 'public'
    or exists (
      select 1 from public.league_members m
      where m.league_id = id and m.profile_id = auth.uid()
    )
  );
create policy "create league as self" on public.leagues
  for insert to authenticated with check (admin_id = auth.uid());
create policy "admin updates league" on public.leagues
  for update to authenticated using (admin_id = auth.uid()) with check (admin_id = auth.uid());

-- league_members: see rosters of your leagues; join/leave handled by server routes (service role)
create policy "read own league rosters" on public.league_members
  for select to authenticated using (
    exists (
      select 1 from public.league_members me
      where me.league_id = league_members.league_id and me.profile_id = auth.uid()
    )
  );

-- rooms / room_players: members of a room (or its league) can read; writes via server routes
create policy "read rooms you are in" on public.rooms
  for select to authenticated using (
    exists (
      select 1 from public.room_players p
      where p.room_id = id and p.profile_id = auth.uid()
    )
    or host_id = auth.uid()
  );
create policy "read fellow room players" on public.room_players
  for select to authenticated using (
    exists (
      select 1 from public.room_players me
      where me.room_id = room_players.room_id and me.profile_id = auth.uid()
    )
  );

-- games: NO client read (state holds every hidden card). Server (service role) bypasses RLS.
-- game_results: players can read results of games they were in + any league they belong to.
create policy "read own results" on public.game_results
  for select to authenticated using (
    profile_id = auth.uid()
    or exists (
      select 1 from public.game_results mine
      where mine.game_id = game_results.game_id and mine.profile_id = auth.uid()
    )
    or (
      league_id is not null and exists (
        select 1 from public.league_members m
        where m.league_id = game_results.league_id and m.profile_id = auth.uid()
      )
    )
  );
