-- Phase 9G: append-only operations for opt-in shared plain-text documents.
create table public.shared_documents (
 id uuid primary key default gen_random_uuid(),
 board_id uuid not null references public.boards(id) on delete cascade,
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 section text not null default '' check(length(section)<=300),
 title text not null check(length(trim(title)) between 1 and 200),
 created_at timestamptz not null default clock_timestamp(),
 unique(id,board_id)
);
create table public.shared_text_batches (
 id uuid primary key,
 document_id uuid not null,
 board_id uuid not null,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 operations jsonb not null check(jsonb_typeof(operations)='array' and jsonb_array_length(operations) between 1 and 2000 and octet_length(operations::text)<=500000),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(document_id,board_id) references public.shared_documents(id,board_id) on delete cascade
);
create index shared_documents_board on public.shared_documents(board_id,section);
create index shared_batches_doc on public.shared_text_batches(document_id,id);
create index shared_batches_board on public.shared_text_batches(board_id);
alter table public.shared_documents enable row level security;
alter table public.shared_text_batches enable row level security;
revoke all on public.shared_documents,public.shared_text_batches from public,anon,authenticated;
grant select,insert,delete on public.shared_documents to authenticated;
grant select,insert on public.shared_text_batches to authenticated;
create policy shared_documents_read on public.shared_documents for select to authenticated using(ib_private.read_post_row(board_id,section,owner_id,'approved',null::timestamptz));
create policy shared_documents_create on public.shared_documents for insert to authenticated with check(owner_id=(select auth.uid()) and ib_private.manager(board_id) and ib_private.section_ok(board_id,section));
create policy shared_documents_delete on public.shared_documents for delete to authenticated using(ib_private.manager(board_id) and ib_private.section_ok(board_id,section));
create policy shared_batches_read on public.shared_text_batches for select to authenticated using(exists(select 1 from public.shared_documents d where d.id=document_id and d.board_id=shared_text_batches.board_id));
create policy shared_batches_insert on public.shared_text_batches for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.shared_documents d where d.id=document_id and d.board_id=shared_text_batches.board_id and ib_private.writable(d.board_id,d.section)));
-- Validate operation envelopes and bind insert IDs to their immutable batch.
create function ib_private.guard_shared_batch() returns trigger language plpgsql set search_path='' as $$
declare op jsonb; i integer:=0;
begin
 for op in select value from jsonb_array_elements(new.operations) loop
  if jsonb_typeof(op)<>'object' or length(coalesce(op->>'id','')) not between 1 and 100 then raise exception 'Invalid shared text operation';end if;
  if op->>'type'='i' then
   if op->>'id'<>new.id::text||':'||i::text or jsonb_typeof(op->'char') is distinct from 'string' or char_length(op->>'char')<>1 or length(coalesce(op->>'after',''))>100 or jsonb_typeof(op->'clock') is distinct from 'number' or (op->>'clock')::numeric not between 1 and 9007199254740991 or trunc((op->>'clock')::numeric)<>(op->>'clock')::numeric then raise exception 'Invalid shared text insertion';end if;
  elsif op->>'type'<>'d' or op->>'type' is null then raise exception 'Invalid shared text operation';end if;
  i:=i+1;
 end loop;
 new.created_at=clock_timestamp();return new;
end$$;
revoke execute on function ib_private.guard_shared_batch() from public,anon,authenticated;
create trigger shared_batch_guard before insert on public.shared_text_batches for each row execute function ib_private.guard_shared_batch();
-- Use server timestamps for append-only assessment histories.
create function ib_private.stamp_learning_entry() returns trigger language plpgsql set search_path='' as $$begin new.created_at=clock_timestamp();return new;end$$;
revoke execute on function ib_private.stamp_learning_entry() from public,anon,authenticated;
create trigger stamp_learning_entry before insert on public.learning_entries for each row execute function ib_private.stamp_learning_entry();
create trigger stamp_learning_feedback before insert on public.learning_feedback for each row execute function ib_private.stamp_learning_entry();
