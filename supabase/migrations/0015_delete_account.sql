-- DEV-560: players can delete their own account (GDPR erasure, Apple 5.1.1(v)).
-- Spec: docs/superpowers/specs/2026-11-17-delete-account-design.md
--
-- Three parts:
--   1. Make the history that other players share survive a removed player. game_results.profile_id
--      and rooms.host_id become nullable and go to NULL (on delete set null) instead of blocking the
--      auth user's deletion. game_results loses its (game_id, profile_id) primary key, which cannot
--      hold a NULL, for a surrogate id plus a unique index (unique indexes allow many NULLs).
--   2. public.delete_account(p_user): hands over or closes what the user hosts or runs, deletes their
--      personal rows, in one transaction. Service role only. Safe to run again.
--   3. Nothing else: the route then deletes the auth user (admin API); profiles cascades from it and
--      the foreign keys above null out the shared history.
-- Apply BEFORE deploying the route. Re-runnable.

-- ===== 1. Shared history survives =====

-- game_results: surrogate primary key, nullable profile_id.
alter table public.game_results add column if not exists id uuid not null default gen_random_uuid();

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.game_results'::regclass and conname = 'game_results_pkey'
      and pg_get_constraintdef(oid) like 'PRIMARY KEY (game_id, profile_id)%'
  ) then
    alter table public.game_results drop constraint game_results_pkey;
    alter table public.game_results add constraint game_results_pkey primary key (id);
  end if;
end
$$;

alter table public.game_results alter column profile_id drop not null;

-- Same guarantee the old primary key gave a real player: one result per player per game.
create unique index if not exists game_results_game_profile_key
  on public.game_results (game_id, profile_id);

alter table public.game_results drop constraint if exists game_results_profile_id_fkey;
alter table public.game_results
  add constraint game_results_profile_id_fkey
  foreign key (profile_id) references public.profiles (id) on delete set null;

-- rooms: a room whose host is gone and nobody took over keeps its games, with no host.
alter table public.rooms alter column host_id drop not null;

alter table public.rooms drop constraint if exists rooms_host_id_fkey;
alter table public.rooms
  add constraint rooms_host_id_fkey
  foreign key (host_id) references public.profiles (id) on delete set null;

-- RLS needs no change: "read own results" tests profile_id = auth.uid() (NULL is never true), the
-- "same game" exists() and the league clause do not read a removed player's id, and "read rooms
-- you are in" tests host_id = auth.uid() the same way. A removed player's results stay readable to
-- the other players of that game and to the members of its league.
-- league_leaderboard groups by profile_id: removed players' rows fall into one NULL group (the
-- view is not read by the app, which aggregates in the leaderboard route).

-- ===== 2. delete_account =====

create or replace function public.delete_account(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_next uuid;
begin
  -- Rooms they host. Someone else sits there: the longest-seated other player becomes host.
  -- Nobody else and no game was ever played: the room goes. Otherwise the room keeps its games
  -- (other players' results hang on them) with no host, and is closed so nobody can join it.
  for r in select id from public.rooms where host_id = p_user for update loop
    select rp.profile_id into v_next
    from public.room_players rp
    where rp.room_id = r.id and rp.profile_id <> p_user
    order by rp.joined_at, rp.seat
    limit 1;

    if v_next is not null then
      update public.rooms set host_id = v_next where id = r.id;
    elsif not exists (select 1 from public.games g where g.room_id = r.id) then
      delete from public.rooms where id = r.id;
    else
      update public.rooms set host_id = null, status = 'finished' where id = r.id;
    end if;
  end loop;

  -- Leagues they run. Another member exists: the longest-standing one becomes admin. Otherwise the
  -- league closes (members and invite go with it; its rooms and results keep, without a league).
  for r in select id from public.leagues where admin_id = p_user for update loop
    select m.profile_id into v_next
    from public.league_members m
    where m.league_id = r.id and m.profile_id <> p_user
    order by m.joined_at, m.profile_id
    limit 1;

    if v_next is not null then
      update public.league_members set role = 'admin' where league_id = r.id and profile_id = v_next;
      update public.leagues set admin_id = v_next where id = r.id;
    else
      delete from public.leagues where id = r.id;
    end if;
  end loop;

  -- Their own rows. (Most would cascade from the profile anyway; deleting them here keeps the
  -- function complete if the auth deletion is retried later.)
  delete from public.saved_rulesets where owner_id = p_user;
  delete from public.league_members where profile_id = p_user;
  delete from public.room_players where profile_id = p_user;

  -- Rate-limit counters (public.rate_limits) are deliberately NOT touched: matching their keys by
  -- user id or email would be a substring match on user-controlled text, and one player could use
  -- it to wipe another player's counters (for instance the per-email code-attempt limit). They
  -- hold no long-lived personal data and the daily keepalive cron prunes expired windows.

  -- Their game_results rows are kept and anonymised by the foreign key when the profile goes
  -- (profile_id -> NULL). Nothing to do here.
end;
$$;

revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;
