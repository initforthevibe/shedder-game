-- Challenge rewards are permanent. Level rewards derive from journey_progress.
create table if not exists public.journey_tricks (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  trick text not null check (trick in ('swap', 'lucky')),
  earned_at timestamptz not null default now(),
  primary key (profile_id, trick)
);
alter table public.journey_tricks enable row level security;
revoke all on table public.journey_tricks from anon, authenticated;
grant select, insert on table public.journey_tricks to service_role;
