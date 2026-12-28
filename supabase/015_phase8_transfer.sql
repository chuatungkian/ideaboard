-- Preserve Phase 8 replies and private interaction preferences in selected local transfers.
create or replace function public.transfer_local_board(backup jsonb, retain_access boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b jsonb:=backup->'board'; r jsonb; bid uuid; source_id uuid; nid uuid; pid uuid; post_map jsonb:='{}'; comment_map jsonb:='{}'; visual_map jsonb:='{}'; payload jsonb;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
  raise exception 'A registered account is required' using errcode='42501';
 end if;
 if jsonb_typeof(b) is distinct from 'object' or b->>'id' is null or octet_length(backup::text)>8388608 then raise exception 'Invalid board or board exceeds 8 MB';end if;
 source_id:=(b->>'id')::uuid;
 if exists(select 1 from jsonb_array_elements(coalesce(backup->'posts','[]')) x where coalesce(x->>'media_path','')<>'' or coalesce(x->'attachments','[]')<>'[]'::jsonb) then raise exception 'Local board references cloud files; transfer cannot copy those files';end if;
 select id into bid from public.boards where owner_id=auth.uid() and organisation_id is null and local_source_id=source_id;
 if bid is not null then return jsonb_build_object('board_id',bid,'already_imported',true);end if;
 insert into public.boards(id,owner_id,local_source_id,title,description,layout,color,sections,fields,presentation,favorite,archived,ai_enabled,created_at)
 values(gen_random_uuid(),auth.uid(),source_id,coalesce(b->>'title','Untitled board'),coalesce(b->>'description',''),coalesce(b->>'layout','Columns'),coalesce(b->>'color','#dce5f2'),coalesce((b->'sections')::jsonb,'[]'::jsonb),coalesce((b->'fields')::jsonb,'[]'::jsonb),coalesce((b->'presentation')::jsonb,'{}'::jsonb),coalesce((b->>'favorite')::boolean,false),coalesce((b->>'archived')::boolean,false),coalesce((b->>'ai_enabled')::boolean,false),coalesce((b->>'created_at')::timestamptz,now())) on conflict(owner_id,local_source_id) where organisation_id is null and local_source_id is not null do nothing returning id into bid;

 if bid is null then
  select id into bid from public.boards where owner_id=auth.uid() and organisation_id is null and local_source_id=source_id;
  return jsonb_build_object('board_id',bid,'already_imported',true);
 end if;
 for r in select value from jsonb_array_elements(coalesce(backup->'posts','[]')) loop
  if r->>'board_id' is distinct from source_id::text or r->>'id' is null or post_map ? (r->>'id') then raise exception 'Invalid post reference';end if;
  nid:=gen_random_uuid(); post_map:=post_map||jsonb_build_object(r->>'id',nid);
 insert into public.posts(id,board_id,user_id,section,title,body,body_html,color,url,author,pinned,created_at,x,y,location,lat,lng,position,answers,poll,presentation,archived)
 values(nid,bid,auth.uid(),coalesce(r->>'section',''),coalesce(r->>'title',''),coalesce(r->>'body',''),coalesce(r->>'body_html',''),coalesce(r->>'color','#ffffff'),coalesce(r->>'url',''),coalesce(r->>'author','Anonymous'),coalesce((r->>'pinned')::boolean,false),coalesce((r->>'created_at')::timestamptz,now()),coalesce((r->>'x')::numeric,20),coalesce((r->>'y')::numeric,20),coalesce(r->>'location',''),(r->>'lat')::numeric,(r->>'lng')::numeric,(r->>'position')::double precision,coalesce((r->'answers')::jsonb,'{}'::jsonb),coalesce((r->'poll')::jsonb,'[]'::jsonb),coalesce((r->'presentation')::jsonb,'{}'::jsonb),coalesce((r->>'archived')::boolean,false));
 end loop;
 for r in select value from jsonb_array_elements(coalesce(backup->'comments','[]')) order by (value->>'parent_id' is not null) loop
  pid:=(post_map->>(r->>'post_id'))::uuid; if pid is null then raise exception 'Invalid comments reference';end if;
  nid:=gen_random_uuid();
  if r->>'parent_id' is not null and not (comment_map ? (r->>'parent_id')) then raise exception 'Invalid comment parent reference';end if;
  insert into public.comments(id,post_id,user_id,author,body,created_at,parent_id)
  values(nid,pid,auth.uid(),coalesce(r->>'author','Anonymous'),coalesce(r->>'body',''),coalesce((r->>'created_at')::timestamptz,now()),(comment_map->>(r->>'parent_id'))::uuid);
  if r->>'id' is not null then comment_map:=comment_map||jsonb_build_object(r->>'id',nid);end if;
 end loop;
 for r in select value from jsonb_array_elements(coalesce(backup->'post_interactions','[]')) loop
  pid:=(post_map->>(r->>'post_id'))::uuid; if pid is null then raise exception 'Invalid interaction reference';end if;
  insert into public.post_interactions(post_id,user_id,kind,value) values(pid,auth.uid(),r->>'kind',r->'value');
 end loop;
 for r in select value from jsonb_array_elements(coalesce(backup->'reactions','[]')) loop
  pid:=(post_map->>(r->>'post_id'))::uuid; if pid is null then raise exception 'Invalid reactions reference';end if;
 insert into public.reactions(id,post_id,user_id)
 values(gen_random_uuid(),pid,auth.uid());
 end loop;
 for r in select value from jsonb_array_elements(coalesce(backup->'poll_votes','[]')) loop
  pid:=(post_map->>(r->>'post_id'))::uuid; if pid is null then raise exception 'Invalid poll_votes reference';end if;
 insert into public.poll_votes(post_id,user_id,choice,created_at)
 values(pid,auth.uid(),(r->>'choice')::integer,coalesce((r->>'created_at')::timestamptz,now()));
 end loop;
 for r in select value from jsonb_array_elements(coalesce(backup->'teacher_feedback','[]')) loop
  pid:=(post_map->>(r->>'post_id'))::uuid; if pid is null then raise exception 'Invalid teacher_feedback reference';end if;
 insert into public.teacher_feedback(id,post_id,author_id,body,created_at)
 values(gen_random_uuid(),pid,auth.uid(),coalesce(r->>'body',''),coalesce((r->>'created_at')::timestamptz,now()));
 end loop;

 for r in select value from jsonb_array_elements(coalesce(backup->'posts','[]')) loop
  update public.posts set status=coalesce(r->>'status','approved'),publish_at=(r->>'publish_at')::timestamptz where id=(post_map->>(r->>'id'))::uuid and board_id=bid;
 end loop;
 for r in select value from jsonb_array_elements(coalesce(backup->'visual_objects','[]')) loop
  if r->>'board_id' is distinct from source_id::text or r->>'id' is null or visual_map ? (r->>'id') then raise exception 'Invalid canvas reference'; end if;
  visual_map:=visual_map||jsonb_build_object(r->>'id',gen_random_uuid());
 end loop;
 for r in select value from jsonb_array_elements(coalesce(backup->'visual_objects','[]')) order by (value->>'kind'='connector') loop
  payload:=coalesce(r->'payload','{}');
  if r->>'kind'='connector' then
   if not (visual_map ? (payload->>'from')) or not (visual_map ? (payload->>'to')) then raise exception 'Missing connector endpoint';end if;
   payload:=payload||jsonb_build_object('from',visual_map->(payload->>'from'),'to',visual_map->(payload->>'to'));
  end if;
 insert into public.visual_objects(id,board_id,user_id,payload,section,kind,x,y,w,h,z,color,body,created_at,updated_at)
 values((visual_map->>(r->>'id'))::uuid,bid,auth.uid(),payload,coalesce(r->>'section',''),coalesce(r->>'kind',''),coalesce((r->>'x')::double precision,0),coalesce((r->>'y')::double precision,0),coalesce((r->>'w')::double precision,180),coalesce((r->>'h')::double precision,100),coalesce((r->>'z')::integer,0),coalesce(r->>'color','#dce5f2'),coalesce(r->>'body',''),coalesce((r->>'created_at')::timestamptz,now()),coalesce((r->>'updated_at')::timestamptz,now()));

 end loop;
 update public.boards set comments=coalesce((b->>'comments')::boolean,true),reactions=coalesce((b->>'reactions')::boolean,true),
  moderation=coalesce((b->>'moderation')::boolean,false),frozen=coalesce((b->>'frozen')::boolean,false),
  blind=coalesce((b->>'blind')::boolean,false),submissions_only=coalesce((b->>'submissions_only')::boolean,false),
  deadline=(b->>'deadline')::timestamptz,visibility=case when retain_access then coalesce(b->>'visibility','private') else 'private' end
 where id=bid;
 return jsonb_build_object('board_id',bid,'already_imported',false);
end $$;
revoke execute on function public.transfer_local_board(jsonb,boolean) from public,anon;
grant execute on function public.transfer_local_board(jsonb,boolean) to authenticated;
