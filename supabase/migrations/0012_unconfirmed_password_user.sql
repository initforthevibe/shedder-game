-- Account pre-hijacking guard (DEV-538 security review, 2026-11-16).
-- Someone could sign up with another person's email and a password of their own; the account then
-- waits unconfirmed. If the real owner later signs in with an emailed link, that link confirms the
-- email and the stranger's password would start to work. Before any link is sent, the app asks this
-- function whether the email belongs to an unconfirmed account that has a password, and if so
-- replaces that password with a random one (auth admin API, service role).
-- Callable by the service role only; it never returns the password, only the user id.
-- Re-runnable.

create or replace function public.unconfirmed_password_user(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  where lower(u.email) = lower(p_email)
    and u.email_confirmed_at is null
    and coalesce(u.encrypted_password, '') <> ''
    and u.deleted_at is null
  limit 1
$$;

revoke all on function public.unconfirmed_password_user(text) from public, anon, authenticated;
grant execute on function public.unconfirmed_password_user(text) to service_role;
