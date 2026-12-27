-- IdeaBoard collaboration/classroom: roles, invitations, scope, classroom controls.
create schema if not exists ib_private;
revoke all on schema ib_private from public, anon;
grant usage on schema ib_private to authenticated;
alter table public.boards add column blind boolean not null default false,
 add column deadline timestamptz,
 add column fields jsonb not null default '[]'::jsonb check(jsonb_typeof(fields)='array'),
 add column submissions_only boolean not null default false;
alter table public.posts add column body_html text not null default '',
 add column media_path text not null default '',
 add column media_type text not null default '',
 add column media_name text not null default '',
 add column publish_at timestamptz,
 add column position double precision,
 add column answers jsonb not null default '{}'::jsonb check(jsonb_typeof(answers)='object'),
 add column poll jsonb not null default '[]'::jsonb check(jsonb_typeof(poll)='array');
create table public.board_members(
 board_id uuid not null references public.boards(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('admin','moderator','writer','reader')),
 section_name text,
 created_at timestamptz not null default now(),
 primary key(board_id,user_id),
 check(section_name is null or role in ('writer','reader'))
);
create table public.board_invites(
 id uuid primary key default gen_random_uuid(),
 board_id uuid not null references public.boards(id) on delete cascade,
 code text unique not null default upper(replace(gen_random_uuid()::text,'-','')),
 role text not null check(role in ('writer','reader','moderator','admin')),
 section_name text,
 expires_at timestamptz not null default now()+interval '7 days',
 created_at timestamptz not null default now(),
 check(section_name is null or role in ('writer','reader'))
);
create table public.poll_votes(
 post_id uuid not null references public.posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 choice integer not null check(choice>=0 and choice<20),
 created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create table public.teacher_feedback(
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.posts(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 body text not null check(length(body) between 1 and 10000),
 created_at timestamptz not null default now()
);
create table public.board_audit(
 id bigint generated always as identity primary key,
 board_id uuid not null references public.boards(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 action text not null,
 entity_id text,
 created_at timestamptz not null default now()
);
create index members_user_idx on public.board_members(user_id);
create index invites_board_idx on public.board_invites(board_id);
create index votes_user_idx on public.poll_votes(user_id);
create index feedback_post_idx on public.teacher_feedback(post_id);
create index feedback_author_idx on public.teacher_feedback(author_id);
create index audit_board_idx on public.board_audit(board_id,created_at desc);
create index audit_actor_idx on public.board_audit(actor_id);
alter table public.board_members enable row level security;
alter table public.board_invites enable row level security;
alter table public.poll_votes enable row level security;
alter table public.teacher_feedback enable row level security;
alter table public.board_audit enable row level security;
revoke all on public.board_members,public.board_invites,public.poll_votes,public.teacher_feedback,public.board_audit from public,anon,authenticated;
grant select,update,delete on public.board_members to authenticated;
grant select,insert,delete on public.board_invites to authenticated;
grant select,insert,delete on public.poll_votes to authenticated;
grant select,insert,delete on public.teacher_feedback to authenticated;
grant select on public.board_audit to authenticated;
-- Security definer helpers are in an unexposed schema and always scope to auth.uid().
create function ib_private.board_role(bid uuid) returns text language sql stable security definer set search_path='' as $$
 select case when b.owner_id=(select auth.uid()) then 'owner'
 when m.role is not null then m.role
 when not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and b.visibility='write' then 'writer'
 when not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and b.visibility='read' then 'reader' end
 from public.boards b left join public.board_members m on m.board_id=b.id and m.user_id=(select auth.uid())
 where b.id=bid and (select auth.uid()) is not null
$$;
create function ib_private.manager(bid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.board_role(bid) in ('owner','admin','moderator'),false)
$$;
create function ib_private.section_ok(bid uuid, sec text) returns boolean language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and ib_private.board_role(bid) is not null and
 not exists(select 1 from public.board_members m where m.board_id=bid and m.user_id=(select auth.uid()) and m.section_name is not null and m.section_name<>sec)
$$;
create function ib_private.writable(bid uuid, sec text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.board_role(bid) in ('owner','admin','moderator','writer') and ib_private.section_ok(bid,sec)
 and not b.frozen and (b.deadline is null or b.deadline>now() or ib_private.manager(bid)),false)
 from public.boards b where b.id=bid
$$;
create function ib_private.read_post_row(bid uuid, sec text, author uuid, state text, scheduled timestamptz) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.section_ok(bid,sec) and
 (ib_private.manager(bid) or author=(select auth.uid()) or
 (state='approved' and (scheduled is null or scheduled<=now()) and not b.submissions_only and
 (not b.blind or exists(select 1 from public.posts mine where mine.board_id=b.id and mine.user_id=(select auth.uid()) and (mine.publish_at is null or mine.publish_at<=now()))))),false)
 from public.boards b where b.id=bid
$$;
create function ib_private.read_post(pid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select ib_private.read_post_row(p.board_id,p.section,p.user_id,p.status,p.publish_at) from public.posts p where p.id=pid
$$;
create function ib_private.engage(pid uuid, kind text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.read_post(p.id) and ib_private.writable(p.board_id,p.section) and p.status='approved' and (p.publish_at is null or p.publish_at<=now())
 and case kind when 'comment' then b.comments when 'reaction' then b.reactions when 'poll' then jsonb_array_length(p.poll)>1 else false end,false)
 from public.posts p join public.boards b on b.id=p.board_id where p.id=pid
$$;
create function ib_private.join_code(input_code text) returns uuid language plpgsql security definer set search_path='' as $$
declare inv public.board_invites%rowtype;
begin
 if (select auth.uid()) is null then raise exception 'Sign in first'; end if;
 select * into inv from public.board_invites where code=upper(trim(input_code)) and expires_at>now();
 if not found then raise exception 'Invalid or expired joining code'; end if;
 if exists(select 1 from public.boards where id=inv.board_id and owner_id=(select auth.uid())) then return inv.board_id; end if;
 if coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and inv.role in ('admin','moderator') then raise exception 'Guest access cannot administer a board'; end if;
 insert into public.board_members(board_id,user_id,role,section_name) values(inv.board_id,(select auth.uid()),inv.role,inv.section_name)
 on conflict(board_id,user_id) do nothing;
 return inv.board_id;
end $$;
create function public.join_board(input_code text) returns uuid language sql security invoker set search_path='' as $$ select ib_private.join_code(input_code) $$;
revoke execute on all functions in schema ib_private from public,anon;
grant execute on all functions in schema ib_private to authenticated;
revoke execute on function public.join_board(text) from public,anon;
grant execute on function public.join_board(text) to authenticated;
alter policy board_read on public.boards using(owner_id=(select auth.uid()) or ib_private.board_role(id) is not null);
alter policy board_create on public.boards with check(owner_id=(select auth.uid()) and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false));
alter policy board_update on public.boards using(ib_private.board_role(id) in ('owner','admin')) with check(ib_private.board_role(id) in ('owner','admin'));
-- An administrator may manage a board but cannot change its owner.
create function ib_private.guard_board() returns trigger language plpgsql set search_path='' as $$
begin if new.owner_id<>old.owner_id or new.id<>old.id then raise exception 'Board ownership is immutable'; end if; return new; end $$;
create trigger ib_guard_board before update on public.boards for each row execute function ib_private.guard_board();
alter policy post_read on public.posts using(ib_private.read_post_row(board_id,section,user_id,status,publish_at));
alter policy post_create on public.posts with check(user_id=(select auth.uid()) and ib_private.writable(board_id,section) and
 (ib_private.manager(board_id) or (not pinned and (not exists(select 1 from public.boards b where b.id=board_id and b.moderation) or status='pending'))));
alter policy post_update on public.posts using(ib_private.writable(board_id,section) and (ib_private.manager(board_id) or user_id=(select auth.uid())))
 with check(ib_private.writable(board_id,section) and (ib_private.manager(board_id) or (user_id=(select auth.uid()) and not pinned and (not exists(select 1 from public.boards b where b.id=board_id and b.moderation) or status='pending'))));
alter policy post_delete on public.posts using(ib_private.writable(board_id,section) and (ib_private.manager(board_id) or user_id=(select auth.uid())));
create or replace function public.guard_post_update() returns trigger language plpgsql set search_path='' as $$
begin
 if new.board_id<>old.board_id or new.user_id<>old.user_id or new.id<>old.id then raise exception 'Post identity is immutable'; end if;
 if not ib_private.manager(old.board_id) then
   if new.status<>old.status or new.pinned<>old.pinned then raise exception 'Only moderators may approve or pin'; end if;
   if exists(select 1 from public.boards where id=old.board_id and moderation) then new.status='pending'; end if;
 end if;
 if new.poll<>old.poll and exists(select 1 from public.poll_votes where post_id=old.id) then raise exception 'Poll choices cannot change after voting begins'; end if;
 return new;
end $$;
alter policy comment_read on public.comments using(ib_private.read_post(post_id));
alter policy comment_add on public.comments with check(user_id=(select auth.uid()) and ib_private.engage(post_id,'comment'));
alter policy comment_remove on public.comments using(ib_private.engage(post_id,'comment') and (user_id=(select auth.uid()) or exists(select 1 from public.posts p where p.id=post_id and ib_private.manager(p.board_id))));
alter policy reaction_read on public.reactions using(ib_private.read_post(post_id));
alter policy reaction_add on public.reactions with check(user_id=(select auth.uid()) and ib_private.engage(post_id,'reaction'));
alter policy reaction_remove on public.reactions using(user_id=(select auth.uid()) and ib_private.engage(post_id,'reaction'));
create policy member_view on public.board_members for select to authenticated using(user_id=(select auth.uid()) or ib_private.manager(board_id));
create policy member_change on public.board_members for update to authenticated using(ib_private.board_role(board_id)='owner') with check(ib_private.board_role(board_id)='owner');
create policy member_remove on public.board_members for delete to authenticated using(ib_private.board_role(board_id)='owner' or user_id=(select auth.uid()));
create policy invite_view on public.board_invites for select to authenticated using(ib_private.board_role(board_id)='owner');
create policy invite_create on public.board_invites for insert to authenticated with check(ib_private.board_role(board_id)='owner' and code ~ '^[A-F0-9]{32}$' and expires_at<=now()+interval '30 days');
create policy invite_remove on public.board_invites for delete to authenticated using(ib_private.board_role(board_id)='owner');
create policy vote_view on public.poll_votes for select to authenticated using(ib_private.read_post(post_id));
create policy vote_add on public.poll_votes for insert to authenticated with check(user_id=(select auth.uid()) and ib_private.engage(post_id,'poll') and exists(select 1 from public.posts p where p.id=post_id and choice<jsonb_array_length(p.poll)));
create policy vote_remove on public.poll_votes for delete to authenticated using(user_id=(select auth.uid()) and ib_private.engage(post_id,'poll'));
create policy feedback_view on public.teacher_feedback for select to authenticated using(exists(select 1 from public.posts p where p.id=post_id and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id))));
create policy feedback_add on public.teacher_feedback for insert to authenticated with check(author_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=post_id and ib_private.manager(p.board_id)));
create policy feedback_remove on public.teacher_feedback for delete to authenticated using(author_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=post_id and ib_private.manager(p.board_id)));
create policy audit_view on public.board_audit for select to authenticated using(ib_private.manager(board_id));
create function ib_private.log_action() returns trigger language plpgsql security definer set search_path='' as $$
declare rowdata jsonb; bid uuid;
begin
 if tg_op='DELETE' then rowdata=to_jsonb(old);else rowdata=to_jsonb(new);end if;
 if tg_table_name='boards' then bid=(rowdata->>'id')::uuid; else bid=(rowdata->>'board_id')::uuid;end if;
 if exists(select 1 from public.boards where id=bid) then
 insert into public.board_audit(board_id,actor_id,action,entity_id) values(bid,(select auth.uid()),tg_table_name||'.'||lower(tg_op),coalesce(rowdata->>'id',rowdata->>'user_id'));end if;
 if tg_op='DELETE' then return old;else return new;end if;
end $$;
revoke execute on function ib_private.log_action() from public,anon,authenticated;
revoke execute on function ib_private.guard_board() from public,anon,authenticated;
create trigger board_audit_trigger after insert or update on public.boards for each row execute function ib_private.log_action();
create trigger post_audit_trigger after insert or update or delete on public.posts for each row execute function ib_private.log_action();
create trigger member_audit_trigger after insert or update or delete on public.board_members for each row execute function ib_private.log_action();
create trigger invite_audit_trigger after insert or delete on public.board_invites for each row execute function ib_private.log_action();
-- Private media: object owner uploads; other users may read only an accessible post attachment.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('ideaboard-media','ideaboard-media',false,20971520,array['image/jpeg','image/png','image/gif','image/webp','audio/webm','audio/ogg','audio/mpeg','audio/mp4','audio/wav','video/webm','video/mp4','application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain']);
create function ib_private.can_upload(object_name text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare parts text[];bid uuid;
begin
 parts=string_to_array(object_name,'/');
 if array_length(parts,1)<>3 or parts[2]<>(select auth.uid())::text then return false; end if;
 begin bid=parts[1]::uuid;exception when invalid_text_representation then return false;end;
 return exists(select 1 from public.boards b where b.id=bid and not b.frozen and (b.deadline is null or b.deadline>now() or ib_private.manager(bid)) and ib_private.board_role(bid) in ('owner','admin','moderator','writer'));
end $$;
revoke execute on function ib_private.can_upload(text) from public,anon;
grant execute on function ib_private.can_upload(text) to authenticated;
create policy ib_media_upload on storage.objects for insert to authenticated with check(bucket_id='ideaboard-media' and ib_private.can_upload(name));
create policy ib_media_read on storage.objects for select to authenticated using(bucket_id='ideaboard-media' and ((storage.foldername(name))[2]=(select auth.uid())::text or exists(select 1 from public.posts p where p.media_path=name and ib_private.read_post(p.id))));
-- Prevent arbitrary cross-board media reference and validate poll/custom fields.
create function ib_private.check_post_media() returns trigger language plpgsql set search_path='' as $$
begin
 if new.media_path<>'' and (split_part(new.media_path,'/',1)<>new.board_id::text or split_part(new.media_path,'/',2)<>new.user_id::text) then raise exception 'Invalid media ownership'; end if;
 if jsonb_array_length(new.poll)>20 then raise exception 'Too many choices'; end if;
 return new;
end $$;
revoke execute on function ib_private.check_post_media() from public,anon,authenticated;
create trigger ib_check_post_media before insert or update on public.posts for each row execute function ib_private.check_post_media();
-- Publish only application tables; no raw private feedback/audit events.
do $$ declare t text; begin
 foreach t in array array['boards','posts','comments','reactions','board_members','poll_votes'] loop
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then execute format('alter publication supabase_realtime add table public.%I',t); end if;
 end loop;
end $$;
