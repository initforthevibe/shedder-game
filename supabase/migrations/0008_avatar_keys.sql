-- Avatar keys: profiles.avatar now holds a key naming one of twelve character images
-- (public/avatars/<key>.webp) instead of a single symbol.
--
-- The key list appears in three places in this file (random_avatar_key(), the backfill's
-- "not in" list, and the profiles_avatar_key_check constraint). All three MUST match AVATARS
-- in src/lib/avatars.ts; a test enforces it. Adding a character needs a new migration.
-- The mascot key "shithead" is deliberately not in this list: the database never assigns it.

-- 1. Widen the length limit. The old inline check from 0001_foundation.sql
--    (check (char_length(avatar) <= 8)) was auto-named profiles_avatar_check.
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles drop constraint if exists profiles_avatar_len_check;
alter table public.profiles
  add constraint profiles_avatar_len_check check (char_length(avatar) <= 24);

-- 2. Uniformly random key, used as the column default for new accounts.
create or replace function public.random_avatar_key()
returns text
language sql
volatile
set search_path = ''
as $$
  select (array[
    'gorilla', 'sailor', 'oldman', 'marnie', 'chicken', 'dove',
    'neckbeard', 'granny', 'disco', 'punk', 'frog', 'tweaker'
  ])[1 + floor(random() * 12)::int];
$$;

-- Not a public RPC. The handle_new_user() trigger is security definer and runs as the
-- function owner, which can always execute it; service_role is granted for server inserts.
revoke all on function public.random_avatar_key() from public, anon, authenticated;
grant execute on function public.random_avatar_key() to service_role;

-- 3. New profiles get a random key. handle_new_user() does not set avatar, so it applies.
alter table public.profiles alter column avatar set default public.random_avatar_key();

-- 4. Backfill every row still holding a legacy symbol (or anything not a key).
update public.profiles
set avatar = public.random_avatar_key()
where avatar not in (
  'gorilla', 'sailor', 'oldman', 'marnie', 'chicken', 'dove',
  'neckbeard', 'granny', 'disco', 'punk', 'frog', 'tweaker'
);

-- 5. Only known keys from now on. Added after the backfill so no existing row violates it.
--    Drop first so the migration stays re-runnable.
alter table public.profiles drop constraint if exists profiles_avatar_key_check;
alter table public.profiles
  add constraint profiles_avatar_key_check check (avatar in (
    'gorilla', 'sailor', 'oldman', 'marnie', 'chicken', 'dove',
    'neckbeard', 'granny', 'disco', 'punk', 'frog', 'tweaker'
  ));
