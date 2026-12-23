-- One private, unranked checkpoint per account. Keep the revision after Quit
-- or completion so an offline device cannot recreate the old deal.
create table if not exists public.journey_deals (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  revision uuid not null,
  -- Preserve the exact versioned wire format, including config key order.
  snapshot text check (octet_length(snapshot) <= 262144)
);

alter table public.journey_deals enable row level security;
revoke all on public.journey_deals from public, anon, authenticated;
grant select, insert, update on public.journey_deals to service_role;
