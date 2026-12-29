-- Personal notes/reminders and inbox, scoped workshop sessions and blind contributions.
create table public.personal_items(
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 workspace_key text not null default 'personal' check(length(workspace_key)<=100), kind text not null check(kind in ('note','reminder','task')),
 title text not null check(length(trim(title)) between 1 and 200), body text not null default '' check(length(body)<=8000),
 due_date date, done boolean not null default false, created_at timestamptz not null default clock_timestamp()
);
create index p17_personal_scope on public.personal_items(user_id,workspace_key,created_at);
alter table public.personal_items enable row level security;
revoke all on public.personal_items from public,anon,authenticated;
grant select,insert,delete on public.personal_items to authenticated;
grant update(title,body,due_date,done) on public.personal_items to authenticated;
create policy p17_personal_read on public.personal_items for select to authenticated using(user_id=(select auth.uid()));
create policy p17_personal_create on public.personal_items for insert to authenticated with check(user_id=(select auth.uid()));
create policy p17_personal_update on public.personal_items for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy p17_personal_delete on public.personal_items for delete to authenticated using(user_id=(select auth.uid()));

create table public.post_mentions(
 id uuid primary key default gen_random_uuid(),post_id uuid not null references public.posts(id) on delete cascade,
 sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 read_at timestamptz,created_at timestamptz not null default clock_timestamp(),check(sender_id<>recipient_id)
);
create index p17_mentions_recipient on public.post_mentions(recipient_id,read_at,created_at);
create index p17_mentions_post on public.post_mentions(post_id);
create index p17_mentions_sender on public.post_mentions(sender_id);
alter table public.post_mentions enable row level security;
revoke all on public.post_mentions from public,anon,authenticated;
grant select,insert on public.post_mentions to authenticated;
grant update(read_at) on public.post_mentions to authenticated;
create policy p17_mentions_read on public.post_mentions for select to authenticated using((recipient_id=(select auth.uid()) or sender_id=(select auth.uid())) and ib_private.read_post(post_id));
-- Explicit recipient only; RLS on membership/presence restricts discovery; no title/body duplicated in inbox.
create policy p17_mentions_create on public.post_mentions for insert to authenticated with check(sender_id=(select auth.uid()) and read_at is null and ib_private.engage(post_id,'comment') and exists(
 select 1 from public.posts p join public.boards b on b.id=p.board_id where p.id=post_id and (b.owner_id=recipient_id or exists(select 1 from public.board_members m where m.board_id=b.id and m.user_id=recipient_id and (m.section_name is null or m.section_name=p.section)) or exists(select 1 from public.board_presence v where v.board_id=b.id and v.user_id=recipient_id and v.section=p.section and v.seen_at>now()-interval '2 minutes'))
));
create policy p17_mentions_mark on public.post_mentions for update to authenticated using(recipient_id=(select auth.uid()) and ib_private.read_post(post_id)) with check(recipient_id=(select auth.uid()) and ib_private.read_post(post_id));

create table public.workshop_sessions(
 id uuid primary key default gen_random_uuid(), board_id uuid not null references public.boards(id) on delete cascade,
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 section text not null default '' check(length(section)<=300),title text not null check(length(trim(title)) between 1 and 200),
 stages jsonb not null check(jsonb_typeof(stages)='array' and jsonb_array_length(stages) between 1 and 20 and octet_length(stages::text)<=30000),
 stage integer not null default 0 check(stage between 0 and 19), state text not null default 'draft' check(state in ('draft','live','paused','finished')),
 deadline timestamptz, remaining_seconds integer not null default 0 check(remaining_seconds between 0 and 3600),
 revealed_stages integer[] not null default '{}' check(cardinality(revealed_stages)<=20),
 revision integer not null default 0 check(revision>=0),created_at timestamptz not null default clock_timestamp()
);
create index p17_workshop_board on public.workshop_sessions(board_id,section,created_at);
create index p17_workshop_owner on public.workshop_sessions(owner_id);
alter table public.workshop_sessions enable row level security;
revoke all on public.workshop_sessions from public,anon,authenticated;
-- Session state is shared; private facilitator notes use personal_items.
grant select on public.workshop_sessions to authenticated;
grant insert(id,board_id,owner_id,section,title,stages) on public.workshop_sessions to authenticated;
grant update(stage,state,deadline,remaining_seconds,revealed_stages,revision) on public.workshop_sessions to authenticated;
create policy p17_workshop_read on public.workshop_sessions for select to authenticated using(ib_private.read_post_row(board_id,section,owner_id,'approved',null::timestamptz) and (state<>'draft' or ib_private.manager(board_id)));
create policy p17_workshop_create on public.workshop_sessions for insert to authenticated with check(owner_id=(select auth.uid()) and ib_private.manager(board_id) and ib_private.writable(board_id,section));
create policy p17_workshop_update on public.workshop_sessions for update to authenticated using(ib_private.manager(board_id) and ib_private.writable(board_id,section)) with check(ib_private.manager(board_id) and ib_private.writable(board_id,section));
create function ib_private.p17_workshop_guard() returns trigger language plpgsql set search_path='' as $$
declare x jsonb; i integer;
begin
 for x in select value from jsonb_array_elements(new.stages) loop
 if jsonb_typeof(x)<>'object' or jsonb_typeof(x->'title') is distinct from 'string' or length(trim(x->>'title')) not between 1 and 200 or jsonb_typeof(x->'minutes') is distinct from 'number' or (x->>'minutes')::numeric<>trunc((x->>'minutes')::numeric) or (x->>'minutes')::numeric not between 1 and 60 or coalesce(x->>'kind','') not in ('brief','brainstorm','discussion','vote','reflection') or jsonb_typeof(x->'blind') is distinct from 'boolean' then raise exception 'Invalid workshop stage';end if;
 end loop;
 if new.stage>=jsonb_array_length(new.stages) then raise exception 'Invalid active stage';end if;
 foreach i in array new.revealed_stages loop if i<0 or i>=jsonb_array_length(new.stages) then raise exception 'Invalid revealed stage';end if;end loop;
 if tg_op='UPDATE' and new.revision<>old.revision+1 then raise exception 'Session revision conflict';end if;
 if new.state='live' and new.deadline is null then raise exception 'Live stage requires deadline';end if;
 return new;
end$$;
revoke execute on function ib_private.p17_workshop_guard() from public,anon,authenticated;
create trigger p17_workshop_guard before insert or update on public.workshop_sessions for each row execute function ib_private.p17_workshop_guard();

create table public.workshop_entries(
 id uuid primary key default gen_random_uuid(),session_id uuid not null references public.workshop_sessions(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 stage integer not null check(stage between 0 and 19),kind text not null check(kind in ('idea','question','ready')),
 author text not null default 'Participant' check(length(author)<=120),body text not null default '' check(length(body)<=4000),
 resolved boolean not null default false,created_at timestamptz not null default clock_timestamp(),
 check(kind='ready' or length(trim(body))>0)
);
create index p17_entry_session on public.workshop_entries(session_id,stage,kind,created_at);
create index p17_entry_user on public.workshop_entries(user_id);
create unique index p17_ready_once on public.workshop_entries(session_id,stage,user_id) where kind='ready';
alter table public.workshop_entries enable row level security;
revoke all on public.workshop_entries from public,anon,authenticated;
grant select,insert on public.workshop_entries to authenticated;
grant update(resolved) on public.workshop_entries to authenticated;
create policy p17_entry_read on public.workshop_entries for select to authenticated using(exists(
 select 1 from public.workshop_sessions s where s.id=session_id and (user_id=(select auth.uid()) or ib_private.manager(s.board_id) or (kind='idea' and (workshop_entries.stage=any(s.revealed_stages) or not coalesce((s.stages->workshop_entries.stage->>'blind')::boolean,true))))
));
create policy p17_entry_create on public.workshop_entries for insert to authenticated with check(user_id=(select auth.uid()) and not resolved and exists(
 select 1 from public.workshop_sessions s where s.id=session_id and s.stage=workshop_entries.stage and s.state='live' and s.deadline>now() and ib_private.writable(s.board_id,s.section)
));
create policy p17_entry_resolve on public.workshop_entries for update to authenticated using(kind='question' and exists(select 1 from public.workshop_sessions s where s.id=session_id and ib_private.manager(s.board_id) and ib_private.writable(s.board_id,s.section))) with check(kind='question' and exists(select 1 from public.workshop_sessions s where s.id=session_id and ib_private.manager(s.board_id) and ib_private.writable(s.board_id,s.section)));
