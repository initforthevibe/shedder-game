-- DEV-1282: moderators can feature a published marketplace ruleset: a badge and a higher sort
-- position, nothing else (it changes no rule and no vote). published_rulesets.featured_at is the
-- moment it was featured, null when it is not. Browser roles have no update on published_rulesets
-- and get none on this column: only the moderator route sets it, with the service role.
-- A featured ruleset is a moderator's pick, so reports never hide it either: the 0042 auto-hide
-- trigger function published_ruleset_auto_hide is replaced below with the same signature and
-- attributes (returns trigger, plpgsql, security definer, empty search_path, execute revoked from
-- the browser roles) and its update gains `and featured_at is null` next to `and not official`.
-- The owner can still hide a featured row by hand. Re-runnable: the column add is guarded.
-- Apply BEFORE deploying the code (the code selects `featured_at`).
alter table public.published_rulesets add column if not exists featured_at timestamptz;

create or replace function public.published_ruleset_auto_hide()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.published_ruleset_reports where ruleset_id = new.ruleset_id) >= 3 then
    update public.published_rulesets set hidden = true where id = new.ruleset_id and not official and featured_at is null;
  end if;
  return null;
end;
$$;

revoke all on function public.published_ruleset_auto_hide() from public, anon, authenticated;
