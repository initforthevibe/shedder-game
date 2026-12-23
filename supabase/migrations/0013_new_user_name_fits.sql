-- New accounts without a display name (a sign-in link on /login for an unknown email) took the part
-- of the email before the @ as their name. Profiles allow 1 to 24 characters, so a longer local part
-- made the insert fail and GoTrue answered "Database error saving new user": the link was never
-- sent. The fallback is now cut to 24 characters (and a given name too, so a crafted signup can't
-- break it either). Found 2026-11-16 while testing DEV-538. Re-runnable.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
        nullif(split_part(new.email, '@', 1), ''),
        'Player'
      ),
      24
    )
  );
  return new;
end;
$$;
