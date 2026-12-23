create function public.append_game_actions(game uuid, new_actions jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.games set actions = actions || new_actions where id = game;
$$;
revoke execute on function public.append_game_actions(uuid, jsonb) from anon, authenticated;
