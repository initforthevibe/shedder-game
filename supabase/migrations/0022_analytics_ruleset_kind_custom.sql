-- DEV-534: count custom rulesets as their own kind in the analytics views.
-- analytics.ruleset_kind(jsonb) used to sort every table into 'basic' or 'sa'. It now returns:
--   'basic'  the Standard preset exactly,
--   'sa'     the Advanced preset exactly,
--   'custom' anything else.
-- Same rule as rulesetChoiceOf (src/lib/game/customRuleset.ts) and rulesetOf
-- (src/lib/analytics/helpers.ts): a table is compared on its powers (reset, mirror, under, burn,
-- skip, reverse, nominate -> rank), its joker count, cards.fourKindSteal and cards.counterEight.
--   Standard: reset 2, mirror 5, under 7, burn 10, no other power, 0 jokers, fourKindSteal on,
--             counterEight off.
--   Advanced: Standard plus skip 8, reverse Q, nominate A, 2 jokers, counterEight on.
-- A ruleset stored before powers could move has no `powers`: it is read like powersOf and
-- jokerCount in src/engine/powers.ts (reset 2 and burn 10 always; mirror5 -> mirror 5,
-- under7 -> under 7, skip8 -> skip 8, reverseQ -> reverse Q, nominateA -> nominate A;
-- jokers = 2 * deckCount when cards.joker is on, else 0). A missing ruleset or one without
-- `cards` counts as 'basic', as before.
-- Only the kind string leaves this function: no ruleset name (RuleConfig.name) is read.
-- Signature, language, volatility and search_path are unchanged, so `create or replace` keeps the
-- dependent views (rooms, games) and the posthog_reader grant from 0010. The view columns and
-- their types do not change. Re-runnable. Apply BEFORE deploying the code.

create or replace function analytics.ruleset_kind(r jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(r -> 'cards') is distinct from 'object' then 'basic'
    when p.reset = '2' and p.mirror = '5' and p.under = '7' and p.burn = '10'
      and p.skip is null and p.reverse is null and p.nominate is null
      and p.jokers = 0 and p.four_kind_steal and not p.counter_eight
    then 'basic'
    when p.reset = '2' and p.mirror = '5' and p.under = '7' and p.burn = '10'
      and p.skip = '8' and p.reverse = 'Q' and p.nominate = 'A'
      and p.jokers = 2 and p.four_kind_steal and p.counter_eight
    then 'sa'
    else 'custom'
  end
  from (
    select
      case when jsonb_typeof(r -> 'powers') = 'object' then r -> 'powers' ->> 'reset'
           else '2' end as reset,
      case when jsonb_typeof(r -> 'powers') = 'object' then r -> 'powers' ->> 'mirror'
           when r -> 'cards' ->> 'mirror5' = 'true' then '5' end as mirror,
      case when jsonb_typeof(r -> 'powers') = 'object' then r -> 'powers' ->> 'under'
           when r -> 'cards' ->> 'under7' = 'true' then '7' end as under,
      case when jsonb_typeof(r -> 'powers') = 'object' then r -> 'powers' ->> 'burn'
           else '10' end as burn,
      case when jsonb_typeof(r -> 'powers') = 'object' then r -> 'powers' ->> 'skip'
           when r -> 'cards' ->> 'skip8' = 'true' then '8' end as skip,
      case when jsonb_typeof(r -> 'powers') = 'object' then r -> 'powers' ->> 'reverse'
           when r -> 'cards' ->> 'reverseQ' = 'true' then 'Q' end as reverse,
      case when jsonb_typeof(r -> 'powers') = 'object' then r -> 'powers' ->> 'nominate'
           when r -> 'cards' ->> 'nominateA' = 'true' then 'A' end as nominate,
      case when jsonb_typeof(r -> 'jokers') = 'number' then (r ->> 'jokers')::numeric
           when r -> 'cards' ->> 'joker' = 'true'
             then 2 * case when jsonb_typeof(r -> 'deckCount') = 'number' then (r ->> 'deckCount')::numeric else 1 end
           else 0 end as jokers,
      coalesce(r -> 'cards' ->> 'fourKindSteal' = 'true', false) as four_kind_steal,
      coalesce(r -> 'cards' ->> 'counterEight' = 'true', false) as counter_eight
  ) p
$$;
