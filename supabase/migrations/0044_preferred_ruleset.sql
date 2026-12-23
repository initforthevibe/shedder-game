-- Preferred ruleset (DEV-1164, spec docs/superpowers/specs/2026-11-30-preferred-ruleset-design.md).
-- A player marks at most one of their saved rulesets as preferred; none marked means Standard.
-- New tables they set up (/play, a new league, practice when signed in) open on it.
-- The flag lives on saved_rulesets, so the existing own-rows RLS covers it and deleting the
-- preferred ruleset falls back to Standard by itself. Never on profiles (readable by every player).
-- Apply this migration BEFORE deploying the code that reads the column.
-- Re-runnable: every statement is guarded.

alter table public.saved_rulesets add column if not exists is_preferred boolean not null default false;

create unique index if not exists saved_rulesets_one_preferred
  on public.saved_rulesets (owner_id) where is_preferred;

-- Sets the caller's preferred ruleset (null: Standard). Security invoker: RLS applies, so only the
-- caller's own rows are read or changed. A per-player lock serialises changes, and the old flag is
-- cleared before the new one is set, so the unique index (checked row by row) never sees two. Returns false when p_id is not one of the
-- caller's rulesets (nothing is changed then).
create or replace function public.set_preferred_ruleset(p_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  -- One change at a time per player (two tabs): otherwise both could clear, then both set, and the
  -- unique index would refuse the second.
  perform pg_advisory_xact_lock(hashtext('saved_rulesets_preferred:' || auth.uid()::text));
  if p_id is not null and not exists (
    select 1 from public.saved_rulesets where id = p_id and owner_id = auth.uid()
  ) then
    return false;
  end if;
  update public.saved_rulesets
     set is_preferred = false
   where owner_id = auth.uid() and is_preferred and (p_id is null or id <> p_id);
  if p_id is not null then
    update public.saved_rulesets
       set is_preferred = true
     where id = p_id and owner_id = auth.uid() and not is_preferred;
  end if;
  return true;
end;
$$;

revoke all on function public.set_preferred_ruleset(uuid) from public, anon;
grant execute on function public.set_preferred_ruleset(uuid) to authenticated;
