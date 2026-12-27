-- Tighten the initial grants and explicitly qualify comment ownership.
revoke all on public.boards,public.posts,public.comments,public.reactions from public, anon, authenticated;
grant select,insert,update,delete on public.boards,public.posts to authenticated;
grant select,insert,delete on public.comments,public.reactions to authenticated;
alter policy comment_remove on public.comments using (
 exists(select 1 from public.posts p join public.boards b on b.id=p.board_id
 where p.id=comments.post_id and not b.frozen
 and (b.owner_id=(select auth.uid()) or comments.user_id=(select auth.uid())))
);
-- The trigger is invoked by PostgreSQL and doesn't need direct API execution.
revoke execute on function public.guard_post_update() from public, anon, authenticated;
alter function public.guard_post_update() set search_path = '';
create index boards_owner_id_idx on public.boards(owner_id);
create index posts_user_id_idx on public.posts(user_id);
create index comments_user_id_idx on public.comments(user_id);
create index reactions_user_id_idx on public.reactions(user_id);
-- Avoid an unqualified table reference when the trigger's search path is empty.
create or replace function public.guard_post_update() returns trigger language plpgsql set search_path='' as $$
begin
 if new.board_id <> old.board_id or new.user_id <> old.user_id then raise exception 'Post ownership and board are immutable'; end if;
 if not exists(select 1 from public.boards where id=old.board_id and owner_id=(select auth.uid())) then
   if new.status <> old.status or new.pinned <> old.pinned then raise exception 'Only board owners may moderate or pin'; end if;
   if exists(select 1 from public.boards where id=old.board_id and moderation) then new.status='pending'; end if;
 end if;
 return new;
end $$;
