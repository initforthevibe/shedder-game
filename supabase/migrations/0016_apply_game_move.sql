-- DEV-557 step 3: one database round trip per move.
--
-- Before, `persist()` in src/lib/game/moveLoop.ts made two to four sequential HTTP calls to
-- PostgREST: the compare-and-swap update of `games`, the `append_game_actions` rpc, and on a
-- finish the room lookup, the `game_results` insert and the `rooms` update. This function does
-- all of it in one transaction behind one call. Spec:
-- docs/superpowers/specs/2026-11-17-single-roundtrip-move-design.md
--
-- Returns the new version when the compare-and-swap won, NULL when it lost (the stored version
-- is not p_expected_version, or the game is no longer 'playing'): the caller must then write
-- nothing else and retry against fresh state, exactly as before. Because it is one transaction a
-- lost CAS leaves no trace, and a won one writes the state, the action log and (on a finish) the
-- results and the room reset together or not at all.
--
-- The room id and the league are read from the stored rows, never taken from the caller.
-- p_results is [{profile_id, position, points, was_shithead}] and is only read when p_finished.
--
-- Rollout order: this migration first, then the code that calls it. The old `append_game_actions`
-- stays in place (nothing else calls it after this change; it is harmless and can go later).

create or replace function public.apply_game_move(
  p_game uuid,
  p_expected_version int,
  p_new_version int,
  p_state jsonb,
  p_actions jsonb,
  p_finished boolean,
  p_results jsonb
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room uuid;
  v_league uuid;
begin
  update public.games g
     set state = p_state,
         version = p_new_version,
         actions = g.actions || p_actions,
         status = case when p_finished then 'finished' else g.status end,
         finished_at = case when p_finished then now() else g.finished_at end
   where g.id = p_game
     and g.version = p_expected_version
     and g.status = 'playing'
  returning g.room_id into v_room;

  if not found then
    return null;
  end if;

  if p_finished then
    select r.league_id into v_league from public.rooms r where r.id = v_room;

    insert into public.game_results (game_id, profile_id, league_id, position, points, was_shithead)
    select p_game,
           (x ->> 'profile_id')::uuid,
           v_league,
           (x ->> 'position')::int,
           (x ->> 'points')::int,
           (x ->> 'was_shithead')::boolean
      from jsonb_array_elements(p_results) as x;

    update public.rooms set status = 'lobby' where id = v_room;
  end if;

  return p_new_version;
end;
$$;

revoke all on function public.apply_game_move(uuid, int, int, jsonb, jsonb, boolean, jsonb)
  from public, anon, authenticated;
grant execute on function public.apply_game_move(uuid, int, int, jsonb, jsonb, boolean, jsonb)
  to service_role;
