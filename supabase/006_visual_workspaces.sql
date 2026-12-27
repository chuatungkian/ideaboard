-- Phase 4: shared vector canvas and mind maps. Existing boards/posts remain intact.
alter table public.boards drop constraint boards_layout_check;
alter table public.boards add constraint boards_layout_check check(layout in ('Wall','Columns','Grid','Table','Freeform','Rows','Timeline','Stream','Map','Whiteboard','Mind Map'));
alter table public.posts add constraint posts_map_coordinates_check
 check ((lat is null and lng is null) or (lat is not null and lng is not null and lat between -85.05113 and 85.05113 and lng between -180 and 180)) not valid;
-- Objects are independently persisted, rather than rewriting a board-wide JSON document.
create table public.visual_objects (
 id uuid primary key,
 board_id uuid not null references public.boards(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 section text not null check(length(section) between 1 and 300),
 kind text not null check(kind in ('note','text','rectangle','ellipse','arrow','stroke','node','connector')),
 x double precision not null default 0 check(x between -1000000 and 1000000),
 y double precision not null default 0 check(y between -1000000 and 1000000),
 w double precision not null default 180 check(w between 1 and 100000),
 h double precision not null default 100 check(h between 1 and 100000),
 z integer not null default 0 check(z between -1000000 and 1000000),
 color text not null default '#dce5f2' check(color ~ '^#[0-9a-fA-F]{6}$'),
 body text not null default '' check(length(body)<=4000),
 payload jsonb not null default '{}'::jsonb check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=65536),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index visual_board_section_idx on public.visual_objects(board_id,section,z);
create index visual_user_idx on public.visual_objects(user_id);
alter table public.visual_objects enable row level security;
revoke all on public.visual_objects from public,anon,authenticated;
grant select,insert,update,delete on public.visual_objects to authenticated;
-- Respect deadline, freeze, breakout restrictions, and classroom submission privacy.
create function ib_private.visual_writable(bid uuid,sec text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.writable(bid,sec) and exists(
 select 1 from public.boards b where b.id=bid and b.sections ? sec and
 (ib_private.manager(bid) or not b.moderation)),false)
$$;
revoke execute on function ib_private.visual_writable(uuid,text) from public,anon;
grant execute on function ib_private.visual_writable(uuid,text) to authenticated;
create policy visual_read on public.visual_objects for select to authenticated
 using(ib_private.read_post_row(board_id,section,user_id,'approved',null::timestamptz));
create policy visual_create on public.visual_objects for insert to authenticated
 with check(user_id=(select auth.uid()) and ib_private.visual_writable(board_id,section));
create policy visual_update on public.visual_objects for update to authenticated
 using(ib_private.visual_writable(board_id,section) and (user_id=(select auth.uid()) or ib_private.manager(board_id)))
 with check(ib_private.visual_writable(board_id,section) and (user_id=(select auth.uid()) or ib_private.manager(board_id)));
create policy visual_remove on public.visual_objects for delete to authenticated
 using(ib_private.visual_writable(board_id,section) and (user_id=(select auth.uid()) or ib_private.manager(board_id)));
create function ib_private.guard_visual() returns trigger language plpgsql set search_path='' as $$
declare endpoint uuid;
begin
 if tg_op='UPDATE' then
  if new.id<>old.id or new.board_id<>old.board_id or new.user_id<>old.user_id or new.created_at<>old.created_at then raise exception 'Visual object ownership is immutable';end if;
  new.updated_at=now();
 end if;
 if new.kind='connector' then
   if new.payload->>'from' is null or new.payload->>'to' is null or new.payload->>'from'=new.payload->>'to' then raise exception 'Connector needs distinct endpoints';end if;
   foreach endpoint in array array[(new.payload->>'from')::uuid,(new.payload->>'to')::uuid] loop
     if not exists(select 1 from public.visual_objects o where o.id=endpoint and o.board_id=new.board_id and o.section=new.section and o.kind not in ('connector','stroke','arrow') and ib_private.read_post_row(o.board_id,o.section,o.user_id,'approved',null::timestamptz)) then raise exception 'Invalid connector endpoint';end if;
   end loop;
 end if;
 if new.kind in ('arrow','stroke') then
   if jsonb_typeof(new.payload->'points') is distinct from 'array' or jsonb_array_length(new.payload->'points') not between 2 and 4000 then raise exception 'Invalid drawing points';end if;
 end if;
 return new;
end $$;
revoke execute on function ib_private.guard_visual() from public,anon,authenticated;
create trigger visual_guard before insert or update on public.visual_objects for each row execute function ib_private.guard_visual();
create trigger visual_audit after insert or update or delete on public.visual_objects for each row execute function ib_private.log_action();
do $$begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='visual_objects') then alter publication supabase_realtime add table public.visual_objects;end if;
end$$;
