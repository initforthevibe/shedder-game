-- DEV-481: a join that races a game start must not add a player after the game was created.
--
-- seatPlayer checks that the room is in the lobby and then inserts the seat; the start route reads
-- the players, creates the game and flips the room to "playing". A join landing between the start's
-- player read and its status flip was seated into a room whose game had already been dealt.
--
-- Fix, in two halves that need each other:
--   1. This trigger: every room_players insert takes a share lock on its room row and refuses
--      unless the room is still in the lobby (error message "room_not_in_lobby"). The share lock
--      conflicts with the start route's status update, so the two serialize on the room row.
--   2. The start route now claims the room first (update rooms set status = 'playing' where
--      status = 'lobby'), then reads the players. Any join committed before the claim is seen by
--      that read; any join after it is refused here. It puts the room back to 'lobby' if the start
--      fails before the game row exists.
--
-- Re-runnable. Apply before deploying the code that maps "room_not_in_lobby".

create or replace function public.room_players_lobby_only()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_status text;
begin
  select status into v_status from public.rooms where id = new.room_id for share;
  if v_status is distinct from 'lobby' then
    raise exception 'room_not_in_lobby';
  end if;
  return new;
end;
$$;

drop trigger if exists room_players_lobby_only on public.room_players;
create trigger room_players_lobby_only
  before insert on public.room_players
  for each row execute function public.room_players_lobby_only();
