-- DEV-520: ruleset marketplace (custom rulesets phase 4).
-- Spec: docs/superpowers/specs/2026-11-18-ruleset-marketplace-design.md
--
-- published_rulesets: a published COPY of a saved ruleset (no link back). Votes: one per player per
-- ruleset, never the author's own, enforced here by the insert policy. Publishing itself goes
-- through the service role only (see below). vote_count is kept by a
-- trigger. Reports: at 3 the ruleset is hidden (the owner flips `hidden` by hand as moderator).
-- author_id is nullable and goes NULL when an account is deleted (published rulesets stay,
-- anonymised); delete_account is redefined below to also drop the votes and reports they made.
-- Apply BEFORE deploying the code. Re-runnable: every statement is guarded.

create table if not exists public.published_rulesets (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 40),
  ruleset jsonb not null check (octet_length(ruleset::text) <= 4096),
  vote_count integer not null default 0 check (vote_count >= 0),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists published_rulesets_popular_idx
  on public.published_rulesets (vote_count desc, created_at desc) where not hidden;
create index if not exists published_rulesets_new_idx
  on public.published_rulesets (created_at desc) where not hidden;
create index if not exists published_rulesets_author_idx on public.published_rulesets (author_id);

create table if not exists public.published_ruleset_votes (
  ruleset_id uuid not null references public.published_rulesets (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (ruleset_id, voter_id)
);

create index if not exists published_ruleset_votes_voter_idx on public.published_ruleset_votes (voter_id);

create table if not exists public.published_ruleset_reports (
  ruleset_id uuid not null references public.published_rulesets (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (ruleset_id, reporter_id)
);

create index if not exists published_ruleset_reports_reporter_idx on public.published_ruleset_reports (reporter_id);

alter table public.published_rulesets enable row level security;
alter table public.published_ruleset_votes enable row level security;
alter table public.published_ruleset_reports enable row level security;

-- published_rulesets: everyone signed in reads the visible ones, authors also read their hidden
-- ones; authors delete their own. There is NO insert or update policy and the browser roles have no
-- insert/update privilege: a row is created only by `POST /api/rulesets/published` (service role),
-- which enforces the name guard, the ruleset shape and the per-player cap. A policy that let a
-- signed-in browser insert directly would bypass all three (security review, DEV-520).
drop policy if exists "published rulesets: visible readable" on public.published_rulesets;
create policy "published rulesets: visible readable" on public.published_rulesets
  for select to authenticated using (not hidden or author_id = auth.uid());

drop policy if exists "published rulesets: publish own" on public.published_rulesets;

drop policy if exists "published rulesets: unpublish own" on public.published_rulesets;
create policy "published rulesets: unpublish own" on public.published_rulesets
  for delete to authenticated using (author_id = auth.uid());

revoke insert, update on public.published_rulesets from anon, authenticated;

-- Defence in depth for the cap: at most 10 published rulesets per author, whoever inserts (it also
-- closes the race between two concurrent publishes that each passed the route's own count; the
-- trigger takes an advisory lock per author so the count itself cannot race).
create or replace function public.published_ruleset_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.author_id is null then
    return new;
  end if;
  -- Serialise concurrent publishes by the same author: without the lock two inserts could both
  -- count 9 under READ COMMITTED and both succeed. The lock is released at the end of the
  -- transaction.
  perform pg_advisory_xact_lock(hashtextextended('published_rulesets:' || new.author_id::text, 0));
  if (select count(*) from public.published_rulesets where author_id = new.author_id) >= 10 then
    raise exception 'too many published rulesets' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.published_ruleset_cap() from public, anon, authenticated;

drop trigger if exists published_rulesets_cap on public.published_rulesets;
create trigger published_rulesets_cap
  before insert on public.published_rulesets
  for each row execute function public.published_ruleset_cap();

-- votes: read and remove your own; add one only for a visible ruleset that is not yours.
drop policy if exists "published votes: own readable" on public.published_ruleset_votes;
create policy "published votes: own readable" on public.published_ruleset_votes
  for select to authenticated using (voter_id = auth.uid());

drop policy if exists "published votes: vote on others" on public.published_ruleset_votes;
create policy "published votes: vote on others" on public.published_ruleset_votes
  for insert to authenticated
  with check (
    voter_id = auth.uid()
    and exists (
      select 1 from public.published_rulesets p
      where p.id = ruleset_id and not p.hidden and p.author_id is distinct from auth.uid()
    )
  );

drop policy if exists "published votes: unvote own" on public.published_ruleset_votes;
create policy "published votes: unvote own" on public.published_ruleset_votes
  for delete to authenticated using (voter_id = auth.uid());

-- reports: write only (nobody reads them through the API; the owner reads them in SQL).
drop policy if exists "published reports: report as self" on public.published_ruleset_reports;
create policy "published reports: report as self" on public.published_ruleset_reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (
      select 1 from public.published_rulesets p
      where p.id = ruleset_id and p.author_id is distinct from auth.uid()
    )
  );

-- Keep vote_count in step with the votes table.
create or replace function public.published_ruleset_vote_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.published_rulesets set vote_count = vote_count + 1 where id = new.ruleset_id;
  else
    update public.published_rulesets set vote_count = greatest(vote_count - 1, 0) where id = old.ruleset_id;
  end if;
  return null;
end;
$$;

revoke all on function public.published_ruleset_vote_count() from public, anon, authenticated;

drop trigger if exists published_ruleset_votes_count on public.published_ruleset_votes;
create trigger published_ruleset_votes_count
  after insert or delete on public.published_ruleset_votes
  for each row execute function public.published_ruleset_vote_count();

-- Hide a ruleset at 3 reports.
create or replace function public.published_ruleset_auto_hide()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.published_ruleset_reports where ruleset_id = new.ruleset_id) >= 3 then
    update public.published_rulesets set hidden = true where id = new.ruleset_id;
  end if;
  return null;
end;
$$;

revoke all on function public.published_ruleset_auto_hide() from public, anon, authenticated;

drop trigger if exists published_ruleset_reports_hide on public.published_ruleset_reports;
create trigger published_ruleset_reports_hide
  after insert on public.published_ruleset_reports
  for each row execute function public.published_ruleset_auto_hide();

-- delete_account (from 0015) plus the marketplace rows.

create or replace function public.delete_account(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_next uuid;
begin
  -- Rooms they host. Someone else sits there: the longest-seated other player becomes host.
  -- Nobody else and no game was ever played: the room goes. Otherwise the room keeps its games
  -- (other players' results hang on them) with no host, and is closed so nobody can join it.
  for r in select id from public.rooms where host_id = p_user for update loop
    select rp.profile_id into v_next
    from public.room_players rp
    where rp.room_id = r.id and rp.profile_id <> p_user
    order by rp.joined_at, rp.seat
    limit 1;

    if v_next is not null then
      update public.rooms set host_id = v_next where id = r.id;
    elsif not exists (select 1 from public.games g where g.room_id = r.id) then
      delete from public.rooms where id = r.id;
    else
      update public.rooms set host_id = null, status = 'finished' where id = r.id;
    end if;
  end loop;

  -- Leagues they run. Another member exists: the longest-standing one becomes admin. Otherwise the
  -- league closes (members and invite go with it; its rooms and results keep, without a league).
  for r in select id from public.leagues where admin_id = p_user for update loop
    select m.profile_id into v_next
    from public.league_members m
    where m.league_id = r.id and m.profile_id <> p_user
    order by m.joined_at, m.profile_id
    limit 1;

    if v_next is not null then
      update public.league_members set role = 'admin' where league_id = r.id and profile_id = v_next;
      update public.leagues set admin_id = v_next where id = r.id;
    else
      delete from public.leagues where id = r.id;
    end if;
  end loop;

  -- Their own rows. (Most would cascade from the profile anyway; deleting them here keeps the
  -- function complete if the auth deletion is retried later.)
  delete from public.saved_rulesets where owner_id = p_user;
  -- Marketplace (0019): votes and reports they made go; the rulesets they published are kept and
  -- anonymised (author_id -> NULL by the foreign key when the profile goes).
  delete from public.published_ruleset_votes where voter_id = p_user;
  delete from public.published_ruleset_reports where reporter_id = p_user;
  delete from public.league_members where profile_id = p_user;
  delete from public.room_players where profile_id = p_user;

  -- Rate-limit counters (public.rate_limits) are deliberately NOT touched: matching their keys by
  -- user id or email would be a substring match on user-controlled text, and one player could use
  -- it to wipe another player's counters (for instance the per-email code-attempt limit). They
  -- hold no long-lived personal data and the daily keepalive cron prunes expired windows.

  -- Their game_results rows are kept and anonymised by the foreign key when the profile goes
  -- (profile_id -> NULL). Nothing to do here.
end;
$$;

revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;
