-- Onboarded marker: profiles.onboarded_at records when a player finished the welcome steps.
-- Existing accounts count as onboarded (the backfill below stamps them now). New accounts
-- start null and are set by the welcome flow.
-- Apply this migration BEFORE deploying the code that reads the column.
-- Re-runnable: the column add is guarded and the backfill only touches null rows.

alter table public.profiles add column if not exists onboarded_at timestamptz;

update public.profiles set onboarded_at = now() where onboarded_at is null;
