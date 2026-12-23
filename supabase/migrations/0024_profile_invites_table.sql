-- DEV-571 follow-up (security review of 0023): profiles is readable by every signed-in player
-- ("profiles are readable", using true), so `profiles.invited_by` would have shown who invited
-- whom to everyone. Invites move to their own table with row level security on and NO policies and
-- no grants for the browser roles: only the service role (our routes) can read or write it.
-- Re-runnable. Apply BEFORE deploying the code that uses the table.

create table if not exists public.profile_invites (
  invitee_id uuid primary key references public.profiles (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (inviter_id <> invitee_id)
);

create index if not exists profile_invites_inviter_idx on public.profile_invites (inviter_id);

alter table public.profile_invites enable row level security;
revoke all on table public.profile_invites from anon, authenticated;

-- Carry over anything recorded in the 0023 column, then remove the column and its guard.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'invited_by'
  ) then
    insert into public.profile_invites (invitee_id, inviter_id)
    select id, invited_by from public.profiles where invited_by is not null
    on conflict (invitee_id) do nothing;
  end if;
end $$;

drop trigger if exists profiles_guard_invited_by on public.profiles;
drop function if exists public.guard_invited_by_column();
drop index if exists public.profiles_invited_by_idx;
alter table public.profiles drop constraint if exists profiles_invited_by_not_self_check;
alter table public.profiles drop column if exists invited_by;
