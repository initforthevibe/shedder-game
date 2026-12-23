-- DEV-541: SHIT series mode. A room can play a series: the shithead of each game earns the next
-- letter of S-H-I-T, and the first player to spell SHIT is the official shithead (series over).
--
-- Letters are DERIVED, never stored: a player's letters are the number of game_results rows with
-- was_shithead = true for games of this room that finished at or after the series start (capped
-- at 4 in code). The only stored fact is when the current series began:
--   rooms.series_started_at  null = no series; a timestamp = a series is on and counts from there.
-- Turning the series on in the lobby sets it to now(); turning it off clears it; the start route
-- sets it to now() again when the previous series is over (a new series, letters back to zero).
-- Display and start rules only: the engine, games and league scoring are untouched.
--
-- Re-runnable. No policy change: the column rides on the existing rooms policies (members read,
-- writes go through the service role in the API routes, like every other rooms column).
-- Apply BEFORE deploying the code that selects it (the room page reads series_started_at).

alter table public.rooms add column if not exists series_started_at timestamptz;
