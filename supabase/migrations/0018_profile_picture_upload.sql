-- DEV-449: upload-your-own profile picture, behind a review gate.
-- Spec: docs/superpowers/specs/2026-11-18-profile-picture-upload-design.md
--
-- profiles.avatar (the character key) is untouched and stays the fallback. An upload adds three
-- nullable columns, two Storage buckets and a trigger that keeps players from approving their own
-- picture. Apply BEFORE deploying the code. Re-runnable.

-- ===== 1. Columns =====

alter table public.profiles add column if not exists avatar_upload_token uuid;
alter table public.profiles add column if not exists avatar_upload_status text;
alter table public.profiles add column if not exists avatar_upload_at timestamptz;

alter table public.profiles drop constraint if exists profiles_avatar_upload_status_check;
alter table public.profiles
  add constraint profiles_avatar_upload_status_check
  check (avatar_upload_status is null or avatar_upload_status in ('pending', 'approved', 'rejected'));

-- Token and status come and go together.
alter table public.profiles drop constraint if exists profiles_avatar_upload_pair_check;
alter table public.profiles
  add constraint profiles_avatar_upload_pair_check
  check ((avatar_upload_token is null) = (avatar_upload_status is null));

-- The moderation queue: pending pictures, oldest first.
create index if not exists profiles_avatar_upload_pending_idx
  on public.profiles (avatar_upload_at)
  where avatar_upload_status = 'pending';

-- ===== 2. Players cannot change the upload columns themselves =====
-- "update own profile" (0001) lets a player update their whole row, which would include approving
-- their own picture. Browser requests run as anon / authenticated; only the service role (our
-- routes) and direct database sessions (auth.role() is null) may change these three columns.

create or replace function public.guard_avatar_upload_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.role()) in ('anon', 'authenticated')
     and (
       new.avatar_upload_token is distinct from old.avatar_upload_token
       or new.avatar_upload_status is distinct from old.avatar_upload_status
       or new.avatar_upload_at is distinct from old.avatar_upload_at
     )
  then
    raise exception 'avatar upload columns are managed by the server' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_avatar_upload on public.profiles;
create trigger profiles_guard_avatar_upload
  before update on public.profiles
  for each row execute function public.guard_avatar_upload_columns();

-- ===== 3. Buckets =====
-- avatar-pending: private. No policy on storage.objects for it, so only the service role (which
--   bypasses RLS) can read or write; the owner and the moderator get short signed URLs from our
--   routes.
-- avatar-approved: public read of object URLs (public buckets serve without a policy; there is no
--   list policy, so the folder cannot be enumerated). Written only by the approve route.
-- Files are our own 512px webp re-encodes, so a small size cap and one mime type.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatar-pending', 'avatar-pending', false, 524288, array['image/webp']),
  ('avatar-approved', 'avatar-approved', true, 524288, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Account deletion: the files cannot be removed from SQL (Storage keeps the bytes outside the
-- database), so POST /api/account/delete removes <profile id>/ from both buckets before it calls
-- delete_account. delete_account (0015) is unchanged; the profile row and these columns go with
-- the auth user.
