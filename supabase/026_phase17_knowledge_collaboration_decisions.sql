-- Additive migration. Keep existing post, mirror and AI policies intact.
create table public.post_text_versions(
 id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts(id) on delete cascade,
 editor_id uuid references auth.users(id) on delete set null, title text not null, body text not null, body_html text not null,
 created_at timestamptz not null default clock_timestamp()
);
create index p17_versions_lookup on public.post_text_versions(post_id,created_at desc);
alter table public.post_text_versions enable row level security;
revoke all on public.post_text_versions from public,anon,authenticated;
grant select on public.post_text_versions to authenticated;
-- Historical content can contain previously removed/private text: restrict to current editors.
create policy p17_versions_read on public.post_text_versions for select to authenticated using(
 exists(select 1 from public.posts p where p.id=post_id and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id)) and ib_private.section_ok(p.board_id,p.section))
);
create function ib_private.p17_record_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (old.title,old.body,old.body_html) is distinct from (new.title,new.body,new.body_html) then
 insert into public.post_text_versions(post_id,editor_id,title,body,body_html) values(old.id,auth.uid(),coalesce(old.title,''),coalesce(old.body,''),coalesce(old.body_html,''));
 end if; return new;
end$$;
revoke all on function ib_private.p17_record_version() from public,anon,authenticated;
create trigger p17_text_version before update on public.posts for each row execute function ib_private.p17_record_version();

create table public.post_review_items(
 id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 author text not null default 'Participant' check(length(author)<=120),
 kind text not null check(kind in ('annotation','suggestion')), anchor text not null default '' check(length(anchor)<=1000),
 note text not null check(length(note) between 1 and 8000), proposed_body text check(length(proposed_body)<=50000),
 base_updated_at timestamptz, state text not null default 'open' check(state in ('open','accepted','rejected')),
 created_at timestamptz not null default clock_timestamp(),
 check((kind='suggestion' and proposed_body is not null and base_updated_at is not null) or (kind='annotation' and proposed_body is null))
);
create index p17_review_lookup on public.post_review_items(post_id,created_at);
create index p17_review_user on public.post_review_items(user_id);
alter table public.post_review_items enable row level security;
revoke all on public.post_review_items from public,anon,authenticated;
grant select,insert on public.post_review_items to authenticated;
grant update(state) on public.post_review_items to authenticated;
create policy p17_review_read on public.post_review_items for select to authenticated using(ib_private.read_post(post_id) and (user_id=(select auth.uid()) or exists(select 1 from public.posts p where p.id=post_id and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id))) or kind='annotation'));
create policy p17_review_create on public.post_review_items for insert to authenticated with check(user_id=(select auth.uid()) and state='open' and exists(select 1 from public.posts p where p.id=post_id and p.status='approved' and not p.archived and ib_private.writable(p.board_id,p.section) and ib_private.engage(p.id,'comment')));
create policy p17_review_resolve on public.post_review_items for update to authenticated using(state='open' and exists(select 1 from public.posts p where p.id=post_id and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id)) and ib_private.writable(p.board_id,p.section))) with check(state in ('accepted','rejected') and exists(select 1 from public.posts p where p.id=post_id and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id)) and ib_private.writable(p.board_id,p.section)));
-- Accept only against the version reviewed; post update and review resolution are atomic.
create function public.p17_accept_suggestion(rid uuid) returns void language plpgsql security invoker set search_path='' as $$
declare r public.post_review_items%rowtype; n integer;
begin
 select * into r from public.post_review_items where id=rid and kind='suggestion' and state='open' for update;
 if not found then raise exception 'Suggestion unavailable';end if;
 update public.post_review_items set state='accepted' where id=rid and state='open';
 get diagnostics n=row_count; if n<>1 then raise exception 'Review permission denied';end if;
 update public.posts set body=r.proposed_body,body_html='' where id=r.post_id and updated_at=r.base_updated_at;
 get diagnostics n=row_count; if n<>1 then raise exception 'Post changed; ask for a new suggestion';end if;
end$$;
revoke all on function public.p17_accept_suggestion(uuid) from public,anon,authenticated;
grant execute on function public.p17_accept_suggestion(uuid) to authenticated;

create table public.decision_sessions(
 id uuid primary key default gen_random_uuid(),board_id uuid not null references public.boards(id) on delete cascade,
 section text not null default '',owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 200),
 mode text not null check(mode in ('dot','consensus','weighted','impact','swot','hats','affinity','nominal','register')),
 options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options) between 1 and 25 and octet_length(options::text)<=24000),
 outcome text not null default '' check(length(outcome)<=12000), closed boolean not null default false,
 created_at timestamptz not null default clock_timestamp()
);
create index p17_decision_board on public.decision_sessions(board_id,section,created_at);
create index p17_decision_owner on public.decision_sessions(owner_id);
alter table public.decision_sessions enable row level security;
revoke all on public.decision_sessions from public,anon,authenticated;
grant select,insert on public.decision_sessions to authenticated;
grant update(outcome,closed) on public.decision_sessions to authenticated;
create policy p17_decisions_read on public.decision_sessions for select to authenticated using(ib_private.read_post_row(board_id,section,owner_id,'approved',null::timestamptz));
create policy p17_decisions_create on public.decision_sessions for insert to authenticated with check(owner_id=(select auth.uid()) and ib_private.manager(board_id) and ib_private.writable(board_id,section));
create policy p17_decisions_update on public.decision_sessions for update to authenticated using(ib_private.manager(board_id) and ib_private.writable(board_id,section)) with check(ib_private.manager(board_id) and ib_private.writable(board_id,section));
create table public.decision_ballots(
 id uuid primary key default gen_random_uuid(),session_id uuid not null references public.decision_sessions(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 scores jsonb not null check(jsonb_typeof(scores)='array' and jsonb_array_length(scores)<=50 and octet_length(scores::text)<=3000),
 created_at timestamptz not null default clock_timestamp(),unique(session_id,user_id)
);
create index p17_ballot_user on public.decision_ballots(user_id);
alter table public.decision_ballots enable row level security;
revoke all on public.decision_ballots from public,anon,authenticated;
grant select,insert on public.decision_ballots to authenticated;
grant update(scores) on public.decision_ballots to authenticated;
create policy p17_ballots_read on public.decision_ballots for select to authenticated using(exists(select 1 from public.decision_sessions s where s.id=session_id));
create policy p17_ballots_create on public.decision_ballots for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.decision_sessions s where s.id=session_id and not s.closed and ib_private.writable(s.board_id,s.section)));
create policy p17_ballots_update on public.decision_ballots for update to authenticated using(user_id=(select auth.uid()) and exists(select 1 from public.decision_sessions s where s.id=session_id and not s.closed and ib_private.writable(s.board_id,s.section))) with check(user_id=(select auth.uid()) and exists(select 1 from public.decision_sessions s where s.id=session_id and not s.closed and ib_private.writable(s.board_id,s.section)));
create function ib_private.p17_validate_ballot() returns trigger language plpgsql set search_path='' as $$
declare m text; n integer; x jsonb; total int:=0; v int;
begin
 select mode,jsonb_array_length(options) into m,n from public.decision_sessions where id=new.session_id and not closed;
 if not found or m not in ('dot','consensus','weighted','impact','nominal') then raise exception 'Voting unavailable'; end if;
 if jsonb_array_length(new.scores)<>n*(case when m in ('weighted','impact') then 2 else 1 end) then raise exception 'Invalid ballot length';end if;
 for x in select value from jsonb_array_elements(new.scores) loop
 if jsonb_typeof(x)<>'number' or (x::text)::numeric<>trunc((x::text)::numeric) or (x::text)::numeric not between 0 and 5 then raise exception 'Scores must be integers from 0 to 5';end if;
 v=(x::text)::int;total=total+v;
 end loop;
 if m in ('dot','nominal') and total>5 then raise exception 'Five vote limit';end if;
 return new;
end$$;
revoke all on function ib_private.p17_validate_ballot() from public,anon,authenticated;
create trigger p17_ballot_guard before insert or update on public.decision_ballots for each row execute function ib_private.p17_validate_ballot();
