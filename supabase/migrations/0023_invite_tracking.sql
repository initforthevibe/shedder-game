-- DEV-571: invite tracking for the "Invite 2 friends" achievement.
-- Spec: docs/superpowers/specs/2026-11-19-invite-tracking-design.md
--
-- profiles.invited_by is the player whose room or league invite first brought this player in. Set
-- once by the server (service role) when the player is seated or joins; never by a browser. Deleting
-- the inviter clears it (on delete set null), so delete_account (0019) needs no change. Apply BEFORE
-- deploying the code. Re-runnable.

alter table public.profiles
  add column if not exists invited_by uuid references public.profiles (id) on delete set null;

alter table public.profiles drop constraint if exists profiles_invited_by_not_self_check;
alter table public.profiles
  add constraint profiles_invited_by_not_self_check
  check (invited_by is null or invited_by <> id);

-- "Who did I invite": the achievement loader reads by inviter.
create index if not exists profiles_invited_by_idx
  on public.profiles (invited_by)
  where invited_by is not null;

-- Players cannot set or change it themselves ("update own profile", 0001, would allow it). Same
-- pattern as guard_avatar_upload_columns (0018): browser requests run as anon / authenticated; only
-- the service role and direct database sessions may write the column.
create or replace function public.guard_invited_by_column()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.role()) in ('anon', 'authenticated')
     and (
       (tg_op = 'INSERT' and new.invited_by is not null)
       or (tg_op = 'UPDATE' and new.invited_by is distinct from old.invited_by)
     )
  then
    raise exception 'invited_by is managed by the server' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_invited_by on public.profiles;
create trigger profiles_guard_invited_by
  before insert or update on public.profiles
  for each row execute function public.guard_invited_by_column();
