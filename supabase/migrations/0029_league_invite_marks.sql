-- DEV-587 (round 3): per-inviter invite marks. Re-runnable. Apply BEFORE deploying the code.
--
-- A mark says "this member invited this player to this league through the by-id / friends flow". It
-- is what the INVITER's panel (the "Invited" chip, the name-search exclusion) is built from, together
-- with a live pending league_invites row, so the inviter's view no longer depends on who owns the
-- shared invite row. That lets a by-id invite on a hidden email invite leave the row untouched (no
-- takeover, no cap bypass) while the inviter still sees exactly what a fresh invite shows.
--
-- Server-only like league_invites (0026): RLS on, NO policies, no grants for the browser roles; only
-- the service role (our routes) reads or writes it. The table is tiny: one row per successful by-id
-- invite (league, inviter, invitee). Account deletion needs nothing extra: all three foreign keys
-- cascade (delete_account deletes the profile).

create table if not exists public.league_invite_marks (
  league_id uuid not null references public.leagues (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (league_id, inviter_id, invitee_id),
  check (inviter_id <> invitee_id)
);

create index if not exists league_invite_marks_inviter_idx on public.league_invite_marks (league_id, inviter_id);

alter table public.league_invite_marks enable row level security;
revoke all on table public.league_invite_marks from anon, authenticated;
