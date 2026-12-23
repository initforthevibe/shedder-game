-- DEV-1009: a player's own table skin, kept on the account. Re-runnable. Apply BEFORE deploying the code.
-- Spec: docs/superpowers/specs/2026-11-29-boss-table-skins-design.md.
--
-- Server-only like journey_progress (0033) and journey_scenes_seen (0040): profiles is readable by every
-- signed-in player, and owning a boss skin reveals a beaten boss, so this is never a column there. Row level
-- security on, NO policies, no grants for the browser roles. Only the service role (GET/PUT
-- /api/account/table-skin) reads or writes it, after checking the unlock against journey_progress.
-- No row means the default purple felt. Account deletion needs nothing extra: the key cascades from profiles.
--
-- The skin list MUST equal TABLE_SKIN_IDS in src/lib/table/skins.ts without "felt" (a test checks it).

create table if not exists public.table_skins (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  skin text not null check (skin in ('disco', 'monastery', 'casino', 'mansion', 'town-hall', 'throne')),
  updated_at timestamptz not null default now()
);

alter table public.table_skins enable row level security;
revoke all on table public.table_skins from anon, authenticated;
