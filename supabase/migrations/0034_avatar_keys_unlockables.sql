-- DEV-595: seven new pickable characters and a guard on the locked ones. Re-runnable. Apply BEFORE
-- deploying the code (the code writes the new keys).
--
-- 1. profiles_avatar_key_check (0008) allows the new keys: r2p2 (a starter anyone may pick) and the six
--    unlockables champ, plunger (monthly titles), cardshark, reaper, lordshithead (journey levels 8, 9,
--    10) and goose (3 stars on all ten levels). The list MUST equal AVATARS in src/lib/avatars.ts; a
--    test enforces it. The journey-only pictures (dancer1, dancer2, cosmo) are NOT allowed here: they
--    are never stored on a profile.
-- 2. random_avatar_key() is NOT changed: new accounts are still dealt one of the original twelve.
-- 3. guard_locked_avatar_keys(): a browser session (anon / authenticated, the same test as
--    guard_avatar_upload_columns in 0018) can never WRITE a locked key to profiles.avatar, whether
--    through our actions or by calling PostgREST directly. Only the service role (our server code,
--    after checking the unlock against journey_progress and the monthly titles) and direct database
--    sessions may. An update that leaves the stored key unchanged is not a write of it, so a player
--    who owns one can still rename themselves from the browser session. The locked list MUST equal
--    LOCKED_AVATAR_KEYS in src/lib/avatars.ts; the same test checks it.
--
-- Existing rows are untouched: they all hold one of the original twelve, which stay valid.

alter table public.profiles drop constraint if exists profiles_avatar_key_check;
alter table public.profiles
  add constraint profiles_avatar_key_check check (avatar in (
    'gorilla', 'sailor', 'oldman', 'marnie', 'chicken', 'dove',
    'neckbeard', 'granny', 'disco', 'punk', 'frog', 'tweaker',
    'r2p2', 'champ', 'plunger', 'cardshark', 'reaper', 'lordshithead', 'goose'
  ));

create or replace function public.guard_locked_avatar_keys()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.role()) in ('anon', 'authenticated')
     and new.avatar in ('champ', 'plunger', 'cardshark', 'reaper', 'lordshithead', 'goose')
     and (tg_op = 'INSERT' or new.avatar is distinct from old.avatar)
  then
    raise exception 'this character is unlocked by the server' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_locked_avatar_keys() from public, anon, authenticated;

drop trigger if exists profiles_guard_locked_avatar on public.profiles;
create trigger profiles_guard_locked_avatar
  before insert or update of avatar on public.profiles
  for each row execute function public.guard_locked_avatar_keys();
