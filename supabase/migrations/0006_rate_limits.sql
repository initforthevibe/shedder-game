-- Per-user rate limiting for mutating/proxy routes (audit RTE-001).
--
-- Fixed-window counter in Postgres — no external store. Each limited route calls
-- check_rate_limit(key, limit, window) via the service-role client; the function
-- atomically increments the current window's counter and returns whether the
-- request is still under the limit.
--
-- Only the server (service_role) ever touches this. The function is locked down:
-- EXECUTE is revoked from anon/authenticated so it is NOT a public RPC endpoint,
-- and the table has RLS enabled with no policies so no client can read/write it.

create table if not exists public.rate_limits (
  key text not null,
  window_start bigint not null, -- epoch seconds, truncated to the window size
  count int not null default 0,
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;
-- No policies: only service_role (bypasses RLS) reads/writes this table.

create or replace function public.check_rate_limit(
  p_key text,
  p_limit int,
  p_window_seconds int
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window bigint := (extract(epoch from now())::bigint / p_window_seconds) * p_window_seconds;
  v_count int;
begin
  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start)
  do update set count = public.rate_limits.count + 1
  returning count into v_count;

  return v_count <= p_limit;
end;
$$;

-- Lock the function down to server-side (service_role) callers only.
revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
