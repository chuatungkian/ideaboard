-- Collaborative qualitative decision sessions: contributions are visible only to
-- participants with access to the parent session. Authors can edit and regroup
-- their own contributions; managers can facilitate in writable sections.
create table public.decision_contributions(
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.decision_sessions(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 category integer not null check(category between 0 and 24),
 author text not null default 'Participant' check(length(author)<=120),
 body text not null check(length(trim(body)) between 1 and 4000),
 created_at timestamptz not null default clock_timestamp()
);
create index p17_contribution_session on public.decision_contributions(session_id,category,created_at);
create index p17_contribution_user on public.decision_contributions(user_id);
alter table public.decision_contributions enable row level security;
revoke all on public.decision_contributions from public,anon,authenticated;
grant select,insert,delete on public.decision_contributions to authenticated;
grant update(category,body) on public.decision_contributions to authenticated;
create policy p17_contribution_read on public.decision_contributions for select to authenticated using(exists(select 1 from public.decision_sessions s where s.id=session_id));
create policy p17_contribution_insert on public.decision_contributions for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.decision_sessions s where s.id=session_id and not s.closed and category<jsonb_array_length(s.options) and ib_private.writable(s.board_id,s.section)));
create policy p17_contribution_update on public.decision_contributions for update to authenticated using(exists(select 1 from public.decision_sessions s where s.id=session_id and not s.closed and (user_id=(select auth.uid()) or ib_private.manager(s.board_id)) and ib_private.writable(s.board_id,s.section))) with check(exists(select 1 from public.decision_sessions s where s.id=session_id and not s.closed and category<jsonb_array_length(s.options) and (user_id=(select auth.uid()) or ib_private.manager(s.board_id)) and ib_private.writable(s.board_id,s.section)));
create policy p17_contribution_delete on public.decision_contributions for delete to authenticated using(exists(select 1 from public.decision_sessions s where s.id=session_id and not s.closed and (user_id=(select auth.uid()) or ib_private.manager(s.board_id)) and ib_private.writable(s.board_id,s.section)));
