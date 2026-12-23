-- DEV-822: the journey has eleven levels (the Town Hall Jester is level 10, the king moves to level 11).
-- Re-runnable. Apply BEFORE deploying the code that lets a player beat level 11.
--
-- Only the range check on journey_progress.level changes. No rows needed moving: when this was written
-- (2026-11-21) production held only level 1 and 2 rows, so nobody had beaten the old level 10 (the king).
alter table public.journey_progress drop constraint if exists journey_progress_level_check;
alter table public.journey_progress
  add constraint journey_progress_level_check check (level between 1 and 11);
