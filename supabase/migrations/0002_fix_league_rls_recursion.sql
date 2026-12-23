-- Break the policy recursion between leagues and league_members with a
-- security-definer membership check (bypasses RLS inside the function).
create function public.is_league_member(league uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.league_members
    where league_id = league and profile_id = auth.uid()
  );
$$;

drop policy "read public or own leagues" on public.leagues;
create policy "read public or own leagues" on public.leagues
  for select to authenticated using (
    visibility = 'public' or public.is_league_member(id)
  );

drop policy "read own league rosters" on public.league_members;
create policy "read own league rosters" on public.league_members
  for select to authenticated using (
    public.is_league_member(league_id)
  );

-- game_results league clause has the same shape; keep it consistent
drop policy "read own results" on public.game_results;
create policy "read own results" on public.game_results
  for select to authenticated using (
    profile_id = auth.uid()
    or exists (
      select 1 from public.game_results mine
      where mine.game_id = game_results.game_id and mine.profile_id = auth.uid()
    )
    or (league_id is not null and public.is_league_member(league_id))
  );

-- default avatar must be a member of the UI's allowed set
alter table public.profiles alter column avatar set default '♠';
