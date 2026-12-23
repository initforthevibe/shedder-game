-- DEV-592: report and block. Re-runnable. Apply BEFORE deploying the code that uses the tables.
--
-- Both tables are server-only like follows (0025) and profile_invites (0024): profiles is readable by
-- every signed-in player, so who blocked whom and who reported whom must never live there. Row level
-- security on, NO policies, no grants for the browser roles. Only the service role (our routes) reads
-- or writes them. Account deletion needs nothing extra (delete_account in 0015): every foreign key
-- cascades from profiles, which the auth deletion removes.
--
-- The TypeScript copy of the numbers is src/lib/moderation/rules.ts; a test keeps them equal.
--   MAX_BLOCKS = 200 per player is a route cap (no trigger).

create table if not exists public.player_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- "Who blocked X" (the follow and invite checks) and a player's own list, newest first.
create index if not exists player_blocks_blocked_idx on public.player_blocks (blocked_id);
create index if not exists player_blocks_blocker_idx on public.player_blocks (blocker_id, created_at desc);

alter table public.player_blocks enable row level security;
revoke all on table public.player_blocks from anon, authenticated;

create table if not exists public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('player', 'chat')),
  reason text not null check (reason in ('spam', 'harassment', 'hate', 'name_or_picture', 'cheating', 'other')),
  note text check (note is null or char_length(note) <= 280),
  room_id uuid,
  message_text text check (message_text is null or char_length(message_text) <= 500),
  status text not null default 'open' check (status in ('open', 'handled', 'dismissed')),
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_id)
);

-- The moderator queue (open, oldest first) and the 24 hour same-reason dedupe.
create index if not exists player_reports_status_idx on public.player_reports (status, created_at);
create index if not exists player_reports_dedupe_idx on public.player_reports (reporter_id, reported_id, reason, created_at desc);

alter table public.player_reports enable row level security;
revoke all on table public.player_reports from anon, authenticated;
