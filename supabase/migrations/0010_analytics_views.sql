-- Analytics views for the PostHog data warehouse (spec: docs/superpowers/specs/2026-11-15-tracking-plan-design.md).
-- PostHog reads ONLY the analytics schema, as the posthog_reader role. The views expose ids
-- (pseudonymous uuids), timestamps and game facts: no display names, emails, avatars, chat,
-- invite or room codes, seeds, game state or action logs. Every view names its columns
-- explicitly; src/lib/__tests__/analyticsViews.test.ts holds the allow-list and fails on any
-- other column or on a reference to a private column.
-- The views run with their owner's rights (no security_invoker), so posthog_reader needs no
-- access to the public schema. The role is created without a password; the password is set
-- outside the repo (Management API) and kept in 1Password.
-- Re-runnable.

create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;

-- "sa" when the ruleset has any Advanced extra (skip, reverse, nominate, jokers, counter-eight),
-- else "basic". Mirrors rulesetOf in src/lib/analytics/helpers.ts; reads old (switches) and new
-- (powers) rulesets alike.
create or replace function analytics.ruleset_kind(r jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(r -> 'powers' ?| array['skip', 'reverse', 'nominate'], false)
      or coalesce((r ->> 'jokers')::int, 0) > 0
      or r -> 'cards' ->> 'skip8' = 'true'
      or r -> 'cards' ->> 'reverseQ' = 'true'
      or r -> 'cards' ->> 'nominateA' = 'true'
      or r -> 'cards' ->> 'joker' = 'true'
      or r -> 'cards' ->> 'counterEight' = 'true'
    then 'sa'
    else 'basic'
  end
$$;

create or replace view analytics.players (player_id, created_at, onboarded_at) as
select p.id, p.created_at, p.onboarded_at
from public.profiles p;

create or replace view analytics.rooms (room_id, host_id, league_id, status, ruleset, created_at) as
select r.id, r.host_id, r.league_id, r.status, analytics.ruleset_kind(r.ruleset), r.created_at
from public.rooms r;

create or replace view analytics.games
  (game_id, room_id, host_id, league_id, status, players, ruleset, created_at, finished_at) as
select
  g.id,
  g.room_id,
  r.host_id,
  r.league_id,
  g.status,
  coalesce(jsonb_array_length(g.state -> 'seats'), 0),
  analytics.ruleset_kind(g.ruleset),
  g.created_at,
  g.finished_at
from public.games g
join public.rooms r on r.id = g.room_id;

create or replace view analytics.game_results
  (game_id, player_id, league_id, position, points, was_shithead, finished_at) as
select gr.game_id, gr.profile_id, gr.league_id, gr.position, gr.points, gr.was_shithead, gr.finished_at
from public.game_results gr;

create or replace view analytics.leagues (league_id, admin_id, visibility, members, created_at) as
select
  l.id,
  l.admin_id,
  l.visibility,
  (select count(*) from public.league_members m where m.league_id = l.id),
  l.created_at
from public.leagues l;

-- The reader: may log in (once a password is set), may read the analytics schema, nothing else.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'posthog_reader') then
    create role posthog_reader nologin;
  end if;
end
$$;

revoke all on all tables in schema analytics from public, anon, authenticated;
revoke all on all functions in schema analytics from public, anon, authenticated;
grant usage on schema analytics to posthog_reader;
grant select on all tables in schema analytics to posthog_reader;
grant execute on function analytics.ruleset_kind(jsonb) to posthog_reader;
alter role posthog_reader set default_transaction_read_only = on;
alter role posthog_reader set statement_timeout = '60s';
