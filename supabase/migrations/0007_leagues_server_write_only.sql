-- Drop client INSERT/UPDATE on leagues; make it server-write-only (audit ACC-002).
--
-- League creation and admin edits go through POST /api/leagues (service_role,
-- which bypasses RLS) where the ruleset jsonb is validated by buildRoomConfig.
-- The direct-write policies let an anon/authenticated client using the public
-- key insert/update a league (with admin_id = auth.uid()) straight to the table,
-- bypassing that validation — the only table in the schema that was still
-- client-writable. The SELECT policy stays (client + server page read leagues).

drop policy if exists "create league as self" on public.leagues;
drop policy if exists "admin updates league" on public.leagues;
