-- Collaborative marks/comments/suggestions/checkpoints: append-only, scoped to an existing document.
create table public.shared_doc_events (
 id uuid primary key default gen_random_uuid(),
 document_id uuid not null references public.shared_documents(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('format','comment','suggestion','decision','version')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=200000),
 created_at timestamptz not null default clock_timestamp()
);
create index shared_doc_events_doc on public.shared_doc_events(document_id,created_at,id);
alter table public.shared_doc_events enable row level security;
revoke all on public.shared_doc_events from public,anon,authenticated;
grant select,insert on public.shared_doc_events to authenticated;
create policy doc_events_select on public.shared_doc_events for select to authenticated
 using(exists(select 1 from public.shared_documents d where d.id=document_id));
create policy doc_events_insert on public.shared_doc_events for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.shared_documents d where d.id=document_id and ib_private.writable(d.board_id,d.section)));
create table public.shared_doc_presence (
 document_id uuid not null references public.shared_documents(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 cursor_id text not null default '' check(length(cursor_id)<=100),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(document_id,user_id)
);
alter table public.shared_doc_presence enable row level security;
revoke all on public.shared_doc_presence from public,anon,authenticated;
grant select,insert,update,delete on public.shared_doc_presence to authenticated;
create policy doc_presence_select on public.shared_doc_presence for select to authenticated
 using(exists(select 1 from public.shared_documents d where d.id=document_id));
create policy doc_presence_insert on public.shared_doc_presence for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.shared_documents d where d.id=document_id));
create policy doc_presence_update on public.shared_doc_presence for update to authenticated
 using(user_id=(select auth.uid()) and exists(select 1 from public.shared_documents d where d.id=document_id))
 with check(user_id=(select auth.uid()) and exists(select 1 from public.shared_documents d where d.id=document_id));
create policy doc_presence_delete on public.shared_doc_presence for delete to authenticated using(user_id=(select auth.uid()));
create function ib_private.phase12_doc_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_TABLE_NAME='shared_doc_presence' then
  if TG_OP='UPDATE' and (new.document_id<>old.document_id or new.user_id<>old.user_id) then raise exception 'Identity cannot change';end if;
  new.updated_at=clock_timestamp();
 else new.created_at=clock_timestamp();end if;
 return new;
end$$;
revoke execute on function ib_private.phase12_doc_stamp() from public,anon,authenticated;
create trigger phase12_presence_stamp before insert or update on public.shared_doc_presence for each row execute function ib_private.phase12_doc_stamp();
create trigger phase12_event_stamp before insert on public.shared_doc_events for each row execute function ib_private.phase12_doc_stamp();
-- Board settings history is limited to non-security metadata, server-created and owner-visible.
create table public.board_setting_versions (
 id uuid primary key default gen_random_uuid(),
 board_id uuid not null references public.boards(id) on delete cascade,
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 created_at timestamptz not null default clock_timestamp()
);
create index board_setting_versions_board on public.board_setting_versions(board_id,created_at desc);
alter table public.board_setting_versions enable row level security;
revoke all on public.board_setting_versions from public,anon,authenticated;
grant select on public.board_setting_versions to authenticated;
create policy board_setting_versions_select on public.board_setting_versions for select to authenticated
 using(ib_private.manager(board_id) and exists(select 1 from public.boards b where b.id=board_id));
create function ib_private.phase12_setting_history() returns trigger language plpgsql security definer set search_path='' as $$
declare previous jsonb; current_settings jsonb;
begin
 if auth.uid() is null then return new;end if;
 previous=jsonb_build_object('title',old.title,'description',old.description,'layout',old.layout,'color',old.color);
 current_settings=jsonb_build_object('title',new.title,'description',new.description,'layout',new.layout,'color',new.color);
 if previous is distinct from current_settings then
  insert into public.board_setting_versions(board_id,snapshot) values(old.id,previous);
  delete from public.board_setting_versions where board_id=old.id and id in
    (select v.id from public.board_setting_versions v where v.board_id=old.id order by v.created_at desc,v.id offset 50);
 end if;
 return new;
end$$;
revoke execute on function ib_private.phase12_setting_history() from public,anon,authenticated;
create trigger phase12_settings_history after update of title,description,layout,color on public.boards for each row execute function ib_private.phase12_setting_history();
