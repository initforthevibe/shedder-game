-- DEV-1003: an official "Advanced" ruleset in the marketplace, authored by shithead.eu.
-- A published_rulesets row with author_id NULL and official = true is the shithead.eu account (the
-- app shows "Official" and "shithead.eu", never "Removed player", and it is never "mine").
-- The cap trigger published_ruleset_cap already returns early for a NULL author, and the delete
-- policy (author_id = auth.uid()) never matches NULL, so no browser can unpublish it. Votes and
-- reports work as for any row, but reports never hide an official row: the 0019 auto-hide trigger
-- function published_ruleset_auto_hide is replaced below with the same signature and attributes
-- (returns trigger, plpgsql, security definer, empty search_path, execute revoked from the browser
-- roles) and an `and not official` on its update. The owner can still hide it by hand.
-- The JSON is the Advanced preset (src/lib/game/customRuleset.ts, presetRuleset("advanced")); a
-- test keeps the two equal. Re-runnable: the column add is guarded and the insert only runs while
-- no official row exists. Apply BEFORE deploying the code (the code selects `official`).
alter table public.published_rulesets add column if not exists official boolean not null default false;

insert into public.published_rulesets (author_id, name, ruleset, official)
select null, 'Advanced', $json${"powers":{"reset":"2","mirror":"5","under":"7","burn":"10","skip":"8","reverse":"Q","nominate":"A"},"jokers":2,"fourKindSteal":true,"counterEight":true}$json$::jsonb, true
where not exists (select 1 from public.published_rulesets where official);

create or replace function public.published_ruleset_auto_hide()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.published_ruleset_reports where ruleset_id = new.ruleset_id) >= 3 then
    update public.published_rulesets set hidden = true where id = new.ruleset_id and not official;
  end if;
  return null;
end;
$$;

revoke all on function public.published_ruleset_auto_hide() from public, anon, authenticated;
