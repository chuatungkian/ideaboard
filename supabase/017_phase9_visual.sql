-- Phase 9D: bounded history and atomic optimistic multi-object changes.
create table public.visual_versions (
 id uuid primary key default gen_random_uuid(),
 board_id uuid not null references public.boards(id) on delete cascade,
 object_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 section text not null,
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=80000),
 created_at timestamptz not null default clock_timestamp()
);
create index visual_versions_object on public.visual_versions(object_id,created_at desc);
create index visual_versions_board on public.visual_versions(board_id);
alter table public.visual_versions enable row level security;
revoke all on public.visual_versions from public,anon,authenticated;
grant select on public.visual_versions to authenticated;
create policy visual_versions_read on public.visual_versions for select to authenticated using(
 (user_id=(select auth.uid()) or ib_private.manager(board_id)) and ib_private.read_post_row(board_id,section,user_id,'approved',null::timestamptz)
);
create function ib_private.capture_visual_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and not exists(select 1 from public.visual_versions where object_id=old.id) then
  insert into public.visual_versions(board_id,object_id,user_id,section,snapshot,created_at) values(old.board_id,old.id,old.user_id,old.section,to_jsonb(old),old.updated_at);
 end if;
 insert into public.visual_versions(board_id,object_id,user_id,section,snapshot) values(new.board_id,new.id,new.user_id,new.section,to_jsonb(new));
 delete from public.visual_versions v where v.id in (select id from public.visual_versions where object_id=new.id order by created_at desc,id desc offset 50);
 return new;
end$$;
revoke execute on function ib_private.capture_visual_version() from public,anon,authenticated;
create trigger phase9_visual_version after insert or update on public.visual_objects for each row execute function ib_private.capture_visual_version();
create function public.phase9_visual_batch(bid uuid,changes jsonb) returns setof public.visual_objects language plpgsql security invoker set search_path='' as $$
declare item jsonb; patch jsonb; cur public.visual_objects; updated public.visual_objects;
begin
 if auth.uid() is null or jsonb_typeof(changes)<>'array' or jsonb_array_length(changes) not between 1 and 100 or octet_length(changes::text)>1000000 then raise exception 'Invalid batch';end if;
 for item in select value from jsonb_array_elements(changes) loop
  patch:=item->'patch';
  if jsonb_typeof(patch) is distinct from 'object' or exists(select 1 from jsonb_object_keys(patch) k where k not in ('x','y','w','h','z','color','body','payload')) then raise exception 'Invalid object patch';end if;
  select * into cur from public.visual_objects v where v.id=(item->>'id')::uuid and v.board_id=bid and v.updated_at=(item->>'expected')::timestamptz for update;
  if not found then raise exception 'Object changed or unavailable';end if;
  updated:=jsonb_populate_record(cur,patch);
  update public.visual_objects set x=updated.x,y=updated.y,w=updated.w,h=updated.h,z=updated.z,color=updated.color,body=updated.body,payload=updated.payload where id=cur.id and board_id=bid returning * into updated;
  if not found then raise exception 'Object update denied';end if;
  return next updated;
 end loop;
 return;
end$$;
revoke execute on function public.phase9_visual_batch(uuid,jsonb) from public,anon;
grant execute on function public.phase9_visual_batch(uuid,jsonb) to authenticated;
