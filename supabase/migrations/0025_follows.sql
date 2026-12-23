-- DEV-580: followers and following. profiles is readable by every signed-in player, so who follows
-- whom lives in its own server-only table (the same pattern as profile_invites, migration 0024):
-- row level security on, NO policies, no grants for the browser roles. Only the service role (our
-- routes) reads or writes it. Account deletion needs nothing extra: both foreign keys cascade.
-- Re-runnable. Apply BEFORE deploying the code that uses the table.

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

-- "Who follows X" (followers list and counts) and newest-first paging of a player's own list.
create index if not exists follows_followee_idx on public.follows (followee_id, created_at desc);
create index if not exists follows_follower_idx on public.follows (follower_id, created_at desc);

alter table public.follows enable row level security;
revoke all on table public.follows from anon, authenticated;
