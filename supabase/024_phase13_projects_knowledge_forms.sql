-- Additive migration, preserving boards/posts/shared documents and existing RLS.
create table public.project_items(
 id uuid primary key default gen_random_uuid(),
 board_id uuid not null references public.boards(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 section text not null default '' check(length(section)<=300),
 kind text not null check(kind in ('task','milestone','sprint','retro')),
 title text not null check(length(trim(title)) between 1 and 250),
 description text not null default '' check(length(description)<=10000),
 status text not null default 'backlog' check(status in ('backlog','todo','doing','review','done')),
 priority text not null default 'medium' check(priority in ('low','medium','high','urgent')),
 assignee text not null default '' check(length(assignee)<=200),
 start_date date,due_date date,completed_at timestamptz,
 points integer not null default 0 check(points between 0 and 100),
 sprint_id uuid references public.project_items(id) on delete set null,
 dependencies uuid[] not null default '{}' check(cardinality(dependencies)<=30),
 raci jsonb not null default '{}' check(jsonb_typeof(raci)='object' and octet_length(raci::text)<=10000),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 check(start_date is null or due_date is null or start_date<=due_date),
 check(sprint_id is null or sprint_id<>id), check(not id=any(dependencies))
);
create index project_items_board_idx on public.project_items(board_id,section,created_at);
create index project_items_user_idx on public.project_items(user_id);
create index project_items_sprint_idx on public.project_items(sprint_id);
alter table public.project_items enable row level security;
revoke all on public.project_items from public,anon,authenticated;
grant select,insert,update,delete on public.project_items to authenticated;
create policy project_read on public.project_items for select to authenticated using(ib_private.read_post_row(board_id,section,user_id,'approved',null::timestamptz));
create policy project_create on public.project_items for insert to authenticated with check(user_id=(select auth.uid()) and ib_private.writable(board_id,section));
create policy project_update on public.project_items for update to authenticated using((user_id=(select auth.uid()) or ib_private.manager(board_id)) and ib_private.writable(board_id,section)) with check((user_id=(select auth.uid()) or ib_private.manager(board_id)) and ib_private.writable(board_id,section));
create policy project_delete on public.project_items for delete to authenticated using((user_id=(select auth.uid()) or ib_private.manager(board_id)) and ib_private.writable(board_id,section));
create function ib_private.phase13_project_guard() returns trigger language plpgsql set search_path='' as $$
declare dep uuid;
begin
 if TG_OP='UPDATE' and (new.board_id<>old.board_id or new.user_id<>old.user_id or new.kind<>old.kind or new.section<>old.section) then raise exception 'Project identity cannot change';end if;
 if new.sprint_id is not null and not exists(select 1 from public.project_items p where p.id=new.sprint_id and p.board_id=new.board_id and p.section=new.section and p.kind='sprint') then raise exception 'Invalid sprint';end if;
 foreach dep in array new.dependencies loop
  if not exists(select 1 from public.project_items p where p.id=dep and p.board_id=new.board_id and p.section=new.section and p.kind in ('task','milestone')) then raise exception 'Invalid dependency';end if;
  if exists(with recursive ancestors(id) as (select dep union select unnest(p.dependencies) from public.project_items p join ancestors a on p.id=a.id where p.board_id=new.board_id and p.section=new.section) select 1 from ancestors where id=new.id) then raise exception 'Circular dependency';end if;
 end loop;
 if new.status='done' then if TG_OP='INSERT' or old.status<>'done' then new.completed_at=clock_timestamp();else new.completed_at=old.completed_at;end if;else new.completed_at=null;end if;
 if TG_OP='INSERT' then new.created_at=clock_timestamp();else new.created_at=old.created_at;end if;
 new.updated_at=clock_timestamp();return new;
end$$;
revoke execute on function ib_private.phase13_project_guard() from public,anon,authenticated;
create trigger phase13_project_guard before insert or update on public.project_items for each row execute function ib_private.phase13_project_guard();

create table public.knowledge_edges(
 id uuid primary key default gen_random_uuid(),
 source_post uuid not null references public.posts(id) on delete cascade,
 target_post uuid references public.posts(id) on delete cascade,
 target_document uuid references public.shared_documents(id) on delete cascade,
 target_board uuid references public.boards(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 label text not null default '' check(length(label)<=120),
 created_at timestamptz not null default clock_timestamp(),
 check(num_nonnulls(target_post,target_document,target_board)=1),check(source_post is distinct from target_post)
);
create unique index knowledge_post_unique on public.knowledge_edges(source_post,target_post) where target_post is not null;
create unique index knowledge_doc_unique on public.knowledge_edges(source_post,target_document) where target_document is not null;
create unique index knowledge_board_unique on public.knowledge_edges(source_post,target_board) where target_board is not null;
create index knowledge_source_idx on public.knowledge_edges(source_post);
create index knowledge_target_post_idx on public.knowledge_edges(target_post);
create index knowledge_target_doc_idx on public.knowledge_edges(target_document);
create index knowledge_target_board_idx on public.knowledge_edges(target_board);
create index knowledge_user_idx on public.knowledge_edges(user_id);
alter table public.knowledge_edges enable row level security;
revoke all on public.knowledge_edges from public,anon,authenticated;
grant select,insert,delete on public.knowledge_edges to authenticated;
create policy knowledge_read on public.knowledge_edges for select to authenticated using(
 exists(select 1 from public.posts p where p.id=source_post)
 and ((target_post is not null and exists(select 1 from public.posts p where p.id=target_post)) or (target_document is not null and exists(select 1 from public.shared_documents d where d.id=target_document)) or (target_board is not null and exists(select 1 from public.boards b where b.id=target_board)))
);
create policy knowledge_create on public.knowledge_edges for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(select 1 from public.posts p where p.id=source_post and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id)) and ib_private.writable(p.board_id,p.section))
 and ((target_post is not null and exists(select 1 from public.posts p where p.id=target_post)) or (target_document is not null and exists(select 1 from public.shared_documents d where d.id=target_document)) or (target_board is not null and exists(select 1 from public.boards b where b.id=target_board)))
);
create policy knowledge_delete on public.knowledge_edges for delete to authenticated using(exists(select 1 from public.posts p where p.id=source_post and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id)) and ib_private.writable(p.board_id,p.section)));

create table public.board_forms(
 id uuid primary key default gen_random_uuid(),
 board_id uuid not null references public.boards(id) on delete cascade,
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 section text not null default '' check(length(section)<=300),
 title text not null check(length(trim(title)) between 1 and 250),
 description text not null default '' check(length(description)<=4000),
 questions jsonb not null default '[]' check(jsonb_typeof(questions)='array' and jsonb_array_length(questions)<=50 and octet_length(questions::text)<=100000),
 published boolean not null default false,
 anonymous boolean not null default false,
 close_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp()
);
create index board_forms_board_idx on public.board_forms(board_id,section,created_at);
create index board_forms_owner_idx on public.board_forms(owner_id);
alter table public.board_forms enable row level security;
revoke all on public.board_forms from public,anon,authenticated;
grant select,insert,update,delete on public.board_forms to authenticated;
create policy forms_read on public.board_forms for select to authenticated using(ib_private.read_post_row(board_id,section,owner_id,'approved',null::timestamptz) and (published or ib_private.manager(board_id)));
create policy forms_create on public.board_forms for insert to authenticated with check(owner_id=(select auth.uid()) and ib_private.manager(board_id) and ib_private.writable(board_id,section));
create policy forms_update on public.board_forms for update to authenticated using(ib_private.manager(board_id) and ib_private.writable(board_id,section)) with check(ib_private.manager(board_id) and ib_private.writable(board_id,section));
create policy forms_delete on public.board_forms for delete to authenticated using(ib_private.manager(board_id) and ib_private.writable(board_id,section));
create table public.form_responses(
 id uuid primary key default gen_random_uuid(),
 form_id uuid not null references public.board_forms(id) on delete cascade,
 user_id uuid references auth.users(id) on delete set null,
 answers jsonb not null check(jsonb_typeof(answers)='object' and octet_length(answers::text)<=100000),
 created_at timestamptz not null default clock_timestamp()
);
create index form_responses_form_idx on public.form_responses(form_id,created_at);
create index form_responses_user_idx on public.form_responses(user_id);
alter table public.form_responses enable row level security;
revoke all on public.form_responses from public,anon,authenticated;
grant select,insert on public.form_responses to authenticated;
create policy responses_read on public.form_responses for select to authenticated using(
 exists(select 1 from public.board_forms f where f.id=form_id and (ib_private.manager(f.board_id) or (user_id=(select auth.uid()) and not f.anonymous)))
);
create policy responses_insert on public.form_responses for insert to authenticated with check(
 exists(select 1 from public.board_forms f where f.id=form_id and f.published and (f.close_at is null or f.close_at>clock_timestamp()) and ib_private.writable(f.board_id,f.section) and ((f.anonymous and user_id is null) or (not f.anonymous and user_id=(select auth.uid()))))
);
create function ib_private.phase13_form_guard() returns trigger language plpgsql set search_path='' as $$
declare q jsonb; k text; seen text[]:='{}'; choices jsonb; previous jsonb:='{}';
begin
 if TG_OP='UPDATE' and (new.board_id<>old.board_id or new.owner_id<>old.owner_id or new.section<>old.section) then raise exception 'Form identity cannot change';end if;
 if TG_OP='UPDATE' and (new.questions is distinct from old.questions or new.anonymous is distinct from old.anonymous) and (old.published or exists(select 1 from public.form_responses r where r.form_id=old.id)) then raise exception 'Duplicate the form to change published questions or anonymity';end if;
 if new.published and jsonb_array_length(new.questions)=0 then raise exception 'Add a question before publishing';end if;
 for q in select value from jsonb_array_elements(new.questions) loop
  k:=q->>'id';if k is null or k!~'^[A-Za-z0-9_-]{1,80}$' or k=any(seen) or coalesce(length(trim(q->>'title')),0) not between 1 and 300 or coalesce(q->>'type','') not in ('text','paragraph','choice','multiple','likert','ranking','number') then raise exception 'Invalid question';end if;
  if q->>'type' in ('choice','multiple','ranking') then
   choices:=q->'options';if jsonb_typeof(choices) is distinct from 'array' or jsonb_array_length(choices) not between 2 and 20 or exists(select 1 from jsonb_array_elements(choices) x where jsonb_typeof(x)<>'string' or length(trim(x#>>'{}')) not between 1 and 200) or (select count(distinct x#>>'{}') from jsonb_array_elements(choices) x)<>jsonb_array_length(choices) then raise exception 'Invalid choices';end if;
  end if;
  if q ? 'when' and q->'when'<>'null'::jsonb then
   if not coalesce((q->'when'->>'id')=any(seen),false) or previous->>(q->'when'->>'id') not in ('choice','likert','text','number') or coalesce(length(q->'when'->>'equals'),0) not between 1 and 200 then raise exception 'Branch must reference an earlier single-answer question';end if;
  end if;
  seen:=array_append(seen,k);previous:=previous||jsonb_build_object(k,q->>'type');
 end loop;
 if TG_OP='UPDATE' then new.created_at=old.created_at;else new.created_at=clock_timestamp();end if;new.updated_at=clock_timestamp();return new;
end$$;
revoke execute on function ib_private.phase13_form_guard() from public,anon,authenticated;
create trigger phase13_form_guard before insert or update on public.board_forms for each row execute function ib_private.phase13_form_guard();
create function ib_private.phase13_response_guard() returns trigger language plpgsql set search_path='' as $$
declare f public.board_forms; q jsonb; k text; v jsonb; visible boolean; accepted jsonb:='{}'; opt jsonb;
begin
 select * into f from public.board_forms where id=new.form_id;
 if not found or not f.published or (f.close_at is not null and f.close_at<=clock_timestamp()) then raise exception 'Form unavailable';end if;
 for q in select value from jsonb_array_elements(f.questions) loop
  k:=q->>'id';visible:=q->'when' is null or q->'when'='null'::jsonb or accepted->>(q->'when'->>'id')=q->'when'->>'equals';v:=new.answers->k;
  if visible is not true then if v is not null then raise exception 'Hidden question answer';end if;continue;end if;
  if v is null or v='null'::jsonb or v='""'::jsonb or v='[]'::jsonb then if coalesce((q->>'required')::boolean,false) then raise exception 'Required question missing';end if;continue;end if;
  if q->>'type' in ('text','paragraph') then if jsonb_typeof(v)<>'string' or length(v#>>'{}')>10000 then raise exception 'Invalid text answer';end if;
  elsif q->>'type'='number' then if jsonb_typeof(v)<>'number' then raise exception 'Invalid number';end if;
  elsif q->>'type'='likert' then if jsonb_typeof(v)<>'number' or v::text not in ('1','2','3','4','5') then raise exception 'Invalid scale';end if;
  elsif q->>'type'='choice' then if not q->'options' @> jsonb_build_array(v) then raise exception 'Invalid choice';end if;
  else
   if jsonb_typeof(v)<>'array' or not q->'options' @> v or (select count(distinct x) from jsonb_array_elements(v) x)<>jsonb_array_length(v) or (q->>'type'='ranking' and jsonb_array_length(v)<>jsonb_array_length(q->'options')) then raise exception 'Invalid selection or ranking';end if;
  end if;
  accepted:=accepted||jsonb_build_object(k,v);
 end loop;
 if accepted<>new.answers then raise exception 'Unexpected answer keys';end if;
 new.created_at=clock_timestamp();return new;
end$$;
revoke execute on function ib_private.phase13_response_guard() from public,anon,authenticated;
create trigger phase13_response_guard before insert on public.form_responses for each row execute function ib_private.phase13_response_guard();
create function public.phase13_submit_form(fid uuid,response jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare f public.board_forms; rid uuid:=gen_random_uuid();
begin
 select * into f from public.board_forms where id=fid;
 if not found or auth.uid() is null then raise exception 'Form unavailable';end if;
 insert into public.form_responses(id,form_id,user_id,answers) values(rid,fid,case when f.anonymous then null else auth.uid() end,response);
 return rid;
end$$;
revoke execute on function public.phase13_submit_form(uuid,jsonb) from public,anon;
grant execute on function public.phase13_submit_form(uuid,jsonb) to authenticated;
