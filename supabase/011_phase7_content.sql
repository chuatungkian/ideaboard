-- Additive metadata. No existing content or attachment is removed.
alter table public.boards add column if not exists presentation jsonb not null default '{}'::jsonb
 check(jsonb_typeof(presentation)='object' and octet_length(presentation::text)<=400000);
alter table public.posts add column if not exists presentation jsonb not null default '{}'::jsonb
 check(jsonb_typeof(presentation)='object' and octet_length(presentation::text)<=400000);
alter table public.posts add column if not exists body_html text not null default '' check(octet_length(body_html)<=100000);
alter table public.posts add column if not exists attachments jsonb not null default '[]'::jsonb
 check(jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=10 and octet_length(attachments::text)<=16000);
alter table public.posts add column if not exists archived boolean not null default false;
-- Preserve the board-membership gate and post visibility restrictions for all media.
alter policy ib_media_read on storage.objects using(bucket_id='ideaboard-media' and
 exists(select 1 from public.boards b where b.id::text=(storage.foldername(name))[1] and ib_private.board_role(b.id) is not null)
 and ((storage.foldername(name))[2]=(select auth.uid())::text or exists(
 select 1 from public.posts p where p.board_id::text=(storage.foldername(name))[1]
 and (p.media_path=name or p.attachments @> jsonb_build_array(jsonb_build_object('media_path',name)))
 and ib_private.read_post(p.id))));
-- Archived content remains accessible to its author and managers only.
create or replace function ib_private.read_post(pid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select ib_private.read_post_row(p.board_id,p.section,p.user_id,p.status,p.publish_at) and
 (not p.archived or p.user_id=(select auth.uid()) or ib_private.manager(p.board_id))
 from public.posts p where p.id=pid
$$;
alter policy post_read on public.posts using(ib_private.read_post_row(board_id,section,user_id,status,publish_at)
 and (not archived or user_id=(select auth.uid()) or ib_private.manager(board_id)));
-- Atomic rename. Retain permissions and content by requiring scoped invitations/members to be reassigned first.
create function ib_private.rename_board_section(bid uuid,old_name text,new_name text) returns boolean language plpgsql security definer set search_path='' as $$
declare b public.boards%rowtype;
begin
 if auth.uid() is null or not coalesce(ib_private.board_role(bid) in ('owner','admin'),false) then raise exception 'Board administrator access required' using errcode='42501';end if;
 select * into b from public.boards where id=bid for update;
 if not found or b.frozen or not (b.sections ? old_name) or new_name is null or length(trim(new_name)) not between 1 and 300 or b.sections ? new_name then raise exception 'Invalid section rename';end if;
 if exists(select 1 from public.board_members where board_id=bid and section_name=old_name)
 or exists(select 1 from public.board_invites where board_id=bid and section_name=old_name and expires_at>now()) then raise exception 'Reassign scoped members and revoke active joining codes first';end if;
 update public.boards set sections=b.sections||jsonb_build_array(new_name) where id=bid;
 update public.posts set section=new_name where board_id=bid and section=old_name;
 update public.visual_objects set section=new_name where board_id=bid and section=old_name and kind<>'connector';
 update public.visual_objects set section=new_name where board_id=bid and section=old_name and kind='connector';
 update public.boards set sections=(select jsonb_agg(case when value=to_jsonb(old_name) then to_jsonb(new_name) else value end order by ord) from jsonb_array_elements(b.sections) with ordinality x(value,ord)) where id=bid;
 return true;
end $$;
revoke execute on function ib_private.rename_board_section(uuid,text,text) from public,anon;
grant execute on function ib_private.rename_board_section(uuid,text,text) to authenticated;
create function public.rename_board_section(bid uuid,old_name text,new_name text) returns boolean language sql security invoker set search_path='' as $$ select ib_private.rename_board_section(bid,old_name,new_name) $$;
revoke execute on function public.rename_board_section(uuid,text,text) from public,anon;
grant execute on function public.rename_board_section(uuid,text,text) to authenticated;
create function ib_private.guard_post_attachments() returns trigger language plpgsql security definer set search_path='' as $$
declare a jsonb; path text;
begin
 for a in select value from jsonb_array_elements(new.attachments) loop
  path:=a->>'media_path';
  if jsonb_typeof(a)<>'object' or path is null or split_part(path,'/',1)<>new.board_id::text
    or (split_part(path,'/',2)<>coalesce(auth.uid()::text,'') and not (tg_op='UPDATE' and (old.attachments @> jsonb_build_array(jsonb_build_object('media_path',path)) or old.media_path=path)))
  then raise exception 'Invalid attachment path';end if;
 end loop;
 return new;
end $$;
revoke execute on function ib_private.guard_post_attachments() from public,anon,authenticated;
create trigger ib_guard_post_attachments before insert or update of attachments on public.posts for each row execute function ib_private.guard_post_attachments();
