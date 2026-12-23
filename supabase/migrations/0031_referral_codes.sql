-- DEV-589: one random referral code per player, carried in every invite link as ?ref=<code> so the
-- inviter can be counted (credit goes through profile_invites, DEV-571). The code is opaque (10
-- random characters from a 32-symbol alphabet, made by the server), not derived from the profile
-- id, name or email, and it is NOT a column on profiles: profiles is readable by every signed-in
-- player. Like profile_invites (0024) this table has row level security on, NO policies and no
-- grants for the browser roles: only the service role (our routes) can read or write it.
-- Re-runnable. Apply BEFORE deploying the code that uses the table.

create table if not exists public.referral_codes (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now(),
  check (code ~ '^[0-9a-hjkmnp-tv-z]{10}$')
);

alter table public.referral_codes enable row level security;
revoke all on table public.referral_codes from anon, authenticated;
