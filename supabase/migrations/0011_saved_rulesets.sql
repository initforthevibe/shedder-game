-- Saved rulesets (custom rulesets phase 3, DEV-519): a player's own named Custom tables.
-- `ruleset` holds the Custom editor's table only: { powers, jokers, fourKindSteal, counterEight }.
-- Table level, turn timer and house rules stay per table. Rooms, games and leagues keep their own
-- copy of a ruleset (with its name), so renaming or deleting a saved one never changes them.
-- Own rows only (RLS); the API routes check the shape (customRulesetProblem) and the per-player cap.
-- Apply this migration BEFORE deploying the code that reads the table.
-- Re-runnable: every statement is guarded.

create table if not exists public.saved_rulesets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  ruleset jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_rulesets_owner_idx on public.saved_rulesets (owner_id, created_at);

alter table public.saved_rulesets enable row level security;

drop policy if exists "saved rulesets: own rows readable" on public.saved_rulesets;
create policy "saved rulesets: own rows readable" on public.saved_rulesets
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists "saved rulesets: insert own" on public.saved_rulesets;
create policy "saved rulesets: insert own" on public.saved_rulesets
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "saved rulesets: update own" on public.saved_rulesets;
create policy "saved rulesets: update own" on public.saved_rulesets
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "saved rulesets: delete own" on public.saved_rulesets;
create policy "saved rulesets: delete own" on public.saved_rulesets
  for delete to authenticated using (owner_id = auth.uid());
