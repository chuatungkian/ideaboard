-- Ephemeral pointer positions, scoped by the existing board and section policy.
create table public.visual_pointer_presence(
 board_id uuid not null references public.boards(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 section text not null default '' check(length(section)<=300),
 x double precision not null check(x between -10000000 and 10000000),
 y double precision not null check(y between -10000000 and 10000000),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(board_id,user_id)
);
alter table public.visual_pointer_presence enable row level security;
revoke all on public.visual_pointer_presence from public,anon,authenticated;
grant select,insert,update,delete on public.visual_pointer_presence to authenticated;
create policy pointer_read on public.visual_pointer_presence for select to authenticated using(ib_private.read_post_row(board_id,section,user_id,'approved',null::timestamptz));
create policy pointer_insert on public.visual_pointer_presence for insert to authenticated with check(user_id=(select auth.uid()) and ib_private.writable(board_id,section));
create policy pointer_update on public.visual_pointer_presence for update to authenticated using(user_id=(select auth.uid()) and ib_private.writable(board_id,section)) with check(user_id=(select auth.uid()) and ib_private.writable(board_id,section));
create policy pointer_delete on public.visual_pointer_presence for delete to authenticated using(user_id=(select auth.uid()));
create function ib_private.phase12_pointer_stamp() returns trigger language plpgsql set search_path='' as $$ begin
 if TG_OP='UPDATE' and (new.board_id<>old.board_id or new.user_id<>old.user_id) then raise exception 'Pointer identity cannot change';end if;
 new.updated_at=clock_timestamp();return new;
end$$;
revoke execute on function ib_private.phase12_pointer_stamp() from public,anon,authenticated;
create trigger phase12_pointer_stamp before insert or update on public.visual_pointer_presence for each row execute function ib_private.phase12_pointer_stamp();
