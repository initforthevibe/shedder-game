-- DEV-587 (round 4): each invite mark gets its own surrogate id. Re-runnable. Apply BEFORE deploying the code.
--
-- The id an inviter gets back from a by-id invite (and uses to withdraw) is the id of THEIR mark, never
-- the id of the shared league_invites row. A withdraw deletes the mark, so invite, withdraw, invite always
-- produces a new id, whether or not a hidden email invite sat under the invite. Server-only like the rest
-- (RLS on, no policies, browser roles revoked, all in 0029).

alter table public.league_invite_marks add column if not exists id uuid not null default gen_random_uuid();

create unique index if not exists league_invite_marks_id_key on public.league_invite_marks (id);

-- Live visible invites made before marks existed keep their inviter's chip under the per-viewer rule.
insert into public.league_invite_marks (league_id, inviter_id, invitee_id)
select i.league_id, i.inviter_id, i.invitee_id
from public.league_invites i
where i.status = 'pending' and i.via_email = false
on conflict (league_id, inviter_id, invitee_id) do nothing;
