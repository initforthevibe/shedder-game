-- Fix infinite recursion in room_players RLS policy.
-- The "read fellow room players" policy queried room_players from within
-- its own policy body, causing PostgreSQL to detect infinite recursion.
-- Fix: use a security-definer function (bypasses RLS inside the function).

create function public.is_room_member(room uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.room_players
    where room_id = room and profile_id = auth.uid()
  );
$$;

-- Drop the recursive policies and replace with function-based ones.
drop policy "read rooms you are in" on public.rooms;
create policy "read rooms you are in" on public.rooms
  for select to authenticated using (
    public.is_room_member(id) or host_id = auth.uid()
  );

drop policy "read fellow room players" on public.room_players;
create policy "read fellow room players" on public.room_players
  for select to authenticated using (
    public.is_room_member(room_id)
  );
