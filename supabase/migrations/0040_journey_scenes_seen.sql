-- DEV-825: which story scenes a player has already seen, kept on the account so a new phone does not
-- replay the prologue. Re-runnable. Apply BEFORE deploying the code that uses the table.
--
-- Server-only like journey_progress (0033), follows (0025) and player_blocks (0032): profiles is readable
-- by every signed-in player, so this must never be a column there. Row level security on, NO policies, no
-- grants for the browser roles. Only the service role (GET/POST /api/journey/scenes) reads or writes it,
-- and a player only ever reaches their own rows.
-- Account deletion needs nothing extra: the foreign key cascades from profiles, which the auth user
-- deletion (and delete_account, 0015) removes.
--
-- scene_id is a short slug (the route validates it against the known scenes; the check only bounds what
-- the table can hold, so later scenes need no migration).

create table if not exists public.journey_scenes_seen (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  scene_id text not null check (char_length(scene_id) between 1 and 64 and scene_id ~ '^[a-z0-9-]+$'),
  seen_at timestamptz not null default now(),
  primary key (profile_id, scene_id)
);

alter table public.journey_scenes_seen enable row level security;
revoke all on table public.journey_scenes_seen from anon, authenticated;
