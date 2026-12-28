-- Guard legacy single-file references as well as newly introduced attachment arrays.
create or replace function ib_private.guard_post_attachments() returns trigger language plpgsql security definer set search_path='' as $$
declare a jsonb; path text;
begin
 if coalesce(new.media_path,'')<>'' and (tg_op='INSERT' or new.media_path is distinct from old.media_path) then
  path:=new.media_path;
  if split_part(path,'/',1)<>new.board_id::text or
   (split_part(path,'/',2)<>coalesce(auth.uid()::text,'') and not (tg_op='UPDATE' and old.attachments @> jsonb_build_array(jsonb_build_object('media_path',path))))
  then raise exception 'Invalid attachment path';end if;
 end if;
 for a in select value from jsonb_array_elements(new.attachments) loop
  path:=a->>'media_path';
  if jsonb_typeof(a)<>'object' or path is null or split_part(path,'/',1)<>new.board_id::text
    or (split_part(path,'/',2)<>coalesce(auth.uid()::text,'') and not (tg_op='UPDATE' and (old.attachments @> jsonb_build_array(jsonb_build_object('media_path',path)) or old.media_path=path)))
  then raise exception 'Invalid attachment path';end if;
 end loop;
 return new;
end $$;
drop trigger ib_guard_post_attachments on public.posts;
create trigger ib_guard_post_attachments before insert or update of attachments,media_path on public.posts for each row execute function ib_private.guard_post_attachments();
