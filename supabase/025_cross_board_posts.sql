-- Mirrors are references, not duplicated content. Access to BOTH endpoints is required.
create table public.post_mirrors (
 id uuid primary key default gen_random_uuid(),
 source_post uuid not null references public.posts(id) on delete cascade,
 board_id uuid not null references public.boards(id) on delete cascade,
 section text not null default '',
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 updated_at timestamptz not null default clock_timestamp(),
 unique(source_post,board_id)
);
create index post_mirrors_board_idx on public.post_mirrors(board_id);
create index post_mirrors_user_idx on public.post_mirrors(user_id);
alter table public.post_mirrors enable row level security;
revoke all on public.post_mirrors from public,anon,authenticated;
grant select,insert,delete on public.post_mirrors to authenticated;
create policy mirror_read on public.post_mirrors for select to authenticated using (
 ib_private.read_post_row(board_id,section,user_id,'approved',null::timestamptz)
 and exists (select 1 from public.posts p join public.boards src on src.id=p.board_id join public.boards dst on dst.id=post_mirrors.board_id
 where p.id=source_post and p.board_id<>post_mirrors.board_id and src.organisation_id is not distinct from dst.organisation_id
 and (post_mirrors.section='' or dst.sections ? post_mirrors.section) and p.status='approved' and not p.archived and (p.publish_at is null or p.publish_at<=now()))
);
create policy mirror_create on public.post_mirrors for insert to authenticated with check (
 user_id=(select auth.uid()) and ib_private.manager(board_id) and ib_private.writable(board_id,section)
 and exists (select 1 from public.posts p join public.boards src on src.id=p.board_id join public.boards dst on dst.id=post_mirrors.board_id
 where p.id=source_post and p.board_id<>post_mirrors.board_id and src.organisation_id is not distinct from dst.organisation_id
 and (p.user_id=(select auth.uid()) or ib_private.manager(p.board_id)) and ib_private.writable(p.board_id,p.section)
 and p.status='approved' and not p.archived and (p.publish_at is null or p.publish_at<=now())
 and (section='' or dst.sections ? post_mirrors.section))
);
create policy mirror_delete on public.post_mirrors for delete to authenticated using (ib_private.manager(board_id) and ib_private.writable(board_id,section));
-- Invoker view: no access escalation and no persisted copy of source content.
create view public.live_post_mirrors with (security_invoker=true) as
 select m.id,m.board_id,m.section,m.source_post,m.updated_at,p.board_id as source_board,p.title,p.body,p.body_html,p.author,p.color,p.url,p.updated_at as source_updated_at
 from public.post_mirrors m join public.posts p on p.id=m.source_post;
revoke all on public.live_post_mirrors from public,anon,authenticated;
grant select on public.live_post_mirrors to authenticated;
-- Only metadata is broadcast, never replicated post contents.
create function ib_private.touch_post_mirrors() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.post_mirrors set updated_at=clock_timestamp() where source_post=new.id;
 return new;
end $$;
revoke execute on function ib_private.touch_post_mirrors() from public,anon,authenticated;
create trigger touch_post_mirrors after update on public.posts for each row execute function ib_private.touch_post_mirrors();
alter publication supabase_realtime add table public.post_mirrors;

-- Move preserves the post ID and all FK-linked records. Only managers of BOTH boards
-- may move, within the same tenant, and storage-bound media must stay put.
create or replace function public.guard_post_update() returns trigger language plpgsql set search_path='' as $$
begin
 if new.user_id<>old.user_id or new.id<>old.id then raise exception 'Post identity is immutable'; end if;
 if new.board_id<>old.board_id then
   if auth.uid() is null or not ib_private.manager(old.board_id) or not ib_private.manager(new.board_id)
      or not ib_private.writable(old.board_id,old.section) or not ib_private.writable(new.board_id,new.section)
      or not exists(select 1 from public.boards src join public.boards dst on src.organisation_id is not distinct from dst.organisation_id where src.id=old.board_id and dst.id=new.board_id and (new.section='' or dst.sections ? new.section))
      or old.media_path<>'' or jsonb_array_length(old.attachments)>0 or new.media_path<>'' or jsonb_array_length(new.attachments)>0
      or old.status<>'approved' or old.archived or (old.publish_at is not null and old.publish_at>now()) then
     raise exception 'Move requires both board managers, same workspace, published post and no uploaded media';
   end if;
 end if;
 if not ib_private.manager(old.board_id) then
   if new.status<>old.status or new.pinned<>old.pinned then raise exception 'Only moderators may approve or pin'; end if;
   if exists(select 1 from public.boards where id=old.board_id and moderation) then new.status='pending'; end if;
 end if;
 if new.poll<>old.poll and exists(select 1 from public.poll_votes where post_id=old.id) then raise exception 'Poll choices cannot change after voting begins'; end if;
 return new;
end $$;
