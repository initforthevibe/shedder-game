-- DEV-1165: the journey power-ups a player has already brought into passed games, kept on the account so
-- a new phone does not hand them out again. Re-runnable. Apply BEFORE deploying the code that uses the table.
--
-- Only what was SPENT is stored. What was earned is derived from journey_progress (0033) every time
-- (level 3 passed: 2 Extra Draws; level 4 passed: 1 Joker Blocker and 1 Starting Joker), and the
-- inventory is earned minus spent. The route (POST /api/journey/power-ups) merges a push by taking the
-- larger count per kind and caps every count at what the stored progress has earned.
--
-- Server-only like journey_progress (0033), journey_scenes_seen (0040), follows (0025) and
-- player_blocks (0032): profiles is readable by every signed-in player, so this must never be a column
-- there. Row level security on, NO policies, no grants for the browser roles. Only the service role
-- reads or writes it, and a player only ever reaches their own row.
-- Account deletion needs nothing extra: the foreign key cascades from profiles, which the auth user
-- deletion (and delete_account, 0015) removes.

create table if not exists public.journey_power_ups_spent (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  blockers smallint not null default 0 check (blockers >= 0),
  draws smallint not null default 0 check (draws >= 0),
  start_jokers smallint not null default 0 check (start_jokers >= 0),
  updated_at timestamptz not null default now()
);

alter table public.journey_power_ups_spent enable row level security;
revoke all on table public.journey_power_ups_spent from anon, authenticated;
