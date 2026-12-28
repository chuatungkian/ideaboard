-- Phase 6G: non-destructive, transactional recovery into a fresh organisation.
-- Invoker privileges and ordinary RLS apply to all restored content.
-- Existing organisations, permissions, accounts, attachment paths and AI credentials are never modified.
create function public.restore_organisation(backup jsonb, new_name text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare oid uuid; j jsonb; nid uuid; bid uuid; bm jsonb:='{}'; fm jsonb:='{}'; um jsonb:='{}'; vm jsonb:='{}'; payload jsonb;
begin
 if (select auth.uid()) is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Registered account required';end if;
 if backup->>'format' is distinct from 'ideaboard-org-export-v1' or octet_length(backup::text)>2000000 then raise exception 'Invalid or oversized IdeaBoard backup (2 MB maximum)';end if;
 if jsonb_array_length(coalesce(backup->'boards','[]'))>100 or jsonb_array_length(coalesce(backup->'posts','[]'))>2000 or jsonb_array_length(coalesce(backup->'visual_objects','[]'))>2000 then raise exception 'Backup exceeds recovery limits';end if;
 oid=public.create_organisation(new_name);
 for j in select value from jsonb_array_elements(coalesce(backup->'org_folders','[]')) loop
  insert into public.org_folders(organisation_id,name,kind) values(oid,j->>'name',j->>'kind') returning id into nid;
  fm=fm||jsonb_build_object(j->>'id',nid);
 end loop;
 for j in select value from jsonb_array_elements(coalesce(backup->'org_units','[]')) loop
  insert into public.org_units(organisation_id,name,kind) values(oid,j->>'name',j->>'kind') returning id into nid;
  um=um||jsonb_build_object(j->>'id',nid);
 end loop;
 for j in select value from jsonb_array_elements(coalesce(backup->'org_resources','[]')) loop
  insert into public.org_resources(organisation_id,kind,title,body,status,due_at)
  values(oid,j->>'kind',j->>'title',coalesce(j->>'body',''),coalesce(j->>'status','open'),(j->>'due_at')::timestamptz);
 end loop;
 for j in select value from jsonb_array_elements(coalesce(backup->'org_roster','[]')) loop
  if um ? (j->>'unit_id') then
   insert into public.org_roster(organisation_id,unit_id,display_name) values(oid,(um->>(j->>'unit_id'))::uuid,j->>'display_name') on conflict do nothing;
  end if;
 end loop;
 for j in select value from jsonb_array_elements(coalesce(backup->'boards','[]')) loop
  nid=gen_random_uuid();
  insert into public.boards(id,organisation_id,folder_id,unit_id,title,description,layout,color,sections,visibility,comments,reactions,moderation,frozen,blind,submissions_only,fields,deadline,ai_enabled)
  values(nid,oid,(fm->>(j->>'folder_id'))::uuid,(um->>(j->>'unit_id'))::uuid,j->>'title',coalesce(j->>'description',''),j->>'layout',j->>'color',coalesce(j->'sections','["Ideas"]'),'private',
   coalesce((j->>'comments')::boolean,true),coalesce((j->>'reactions')::boolean,true),false,false,coalesce((j->>'blind')::boolean,false),coalesce((j->>'submissions_only')::boolean,false),coalesce(j->'fields','[]'),(j->>'deadline')::timestamptz,false);
  bm=bm||jsonb_build_object(j->>'id',nid);
 end loop;
 for j in select value from jsonb_array_elements(coalesce(backup->'posts','[]')) loop
  bid=(bm->>(j->>'board_id'))::uuid;
  if bid is null then raise exception 'Backup post references an absent board';end if;
  insert into public.posts(id,board_id,section,title,body,color,url,author,status,pinned,x,y,location,lat,lng,publish_at,position,answers,poll)
  values(gen_random_uuid(),bid,j->>'section',coalesce(j->>'title',''),coalesce(j->>'body',''),j->>'color',coalesce(j->>'url',''),coalesce(j->>'author','Recovered author'),
   coalesce(j->>'status','approved'),coalesce((j->>'pinned')::boolean,false),coalesce((j->>'x')::numeric,20),coalesce((j->>'y')::numeric,20),coalesce(j->>'location',''),
   (j->>'lat')::numeric,(j->>'lng')::numeric,(j->>'publish_at')::timestamptz,(j->>'position')::double precision,coalesce(j->'answers','{}'),coalesce(j->'poll','[]'));
 end loop;
 -- Allocate fresh IDs before linking canvas elements. Foreign or invalid links fail atomically.
 for j in select value from jsonb_array_elements(coalesce(backup->'visual_objects','[]')) loop
  vm=vm||jsonb_build_object(j->>'id',gen_random_uuid());
 end loop;
 for j in select value from jsonb_array_elements(coalesce(backup->'visual_objects','[]')) order by case when value->>'kind'='connector' then 1 else 0 end loop
  bid=(bm->>(j->>'board_id'))::uuid;payload=coalesce(j->'payload','{}');
  if bid is null then raise exception 'Backup canvas object references an absent board';end if;
  if j->>'kind'='connector' then
   payload=payload||jsonb_build_object('from',vm->>(payload->>'from'),'to',vm->>(payload->>'to'));
  end if;
  insert into public.visual_objects(id,board_id,section,kind,x,y,w,h,z,color,body,payload)
  values((vm->>(j->>'id'))::uuid,bid,j->>'section',j->>'kind',(j->>'x')::double precision,(j->>'y')::double precision,(j->>'w')::double precision,(j->>'h')::double precision,(j->>'z')::integer,j->>'color',coalesce(j->>'body',''),payload);
 end loop;
 -- Restore non-access settings after content load, preserving default-private visibility and AI-off.
 for j in select value from jsonb_array_elements(coalesce(backup->'boards','[]')) loop
  update public.boards set moderation=coalesce((j->>'moderation')::boolean,false),frozen=coalesce((j->>'frozen')::boolean,false),archived=coalesce((j->>'archived')::boolean,false) where id=(bm->>(j->>'id'))::uuid;
 end loop;
 return oid;
end $$;
revoke execute on function public.restore_organisation(jsonb,text) from public,anon;
grant execute on function public.restore_organisation(jsonb,text) to authenticated;
-- Organisation admins can manage institutional board invitations/members without taking ownership.
create function ib_private.org_board_admin(bid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(exists(select 1 from public.boards b where b.id=bid and b.organisation_id is not null and ib_private.org_admin(b.organisation_id)),false)
$$;
revoke execute on function ib_private.org_board_admin(uuid) from public,anon;
grant execute on function ib_private.org_board_admin(uuid) to authenticated;
alter policy member_change on public.board_members using(ib_private.board_role(board_id)='owner' or ib_private.org_board_admin(board_id)) with check(ib_private.board_role(board_id)='owner' or ib_private.org_board_admin(board_id));
alter policy member_remove on public.board_members using(ib_private.board_role(board_id) is not null and (ib_private.board_role(board_id)='owner' or ib_private.org_board_admin(board_id) or user_id=(select auth.uid())));
alter policy invite_view on public.board_invites using(ib_private.board_role(board_id)='owner' or ib_private.org_board_admin(board_id));
alter policy invite_create on public.board_invites with check((ib_private.board_role(board_id)='owner' or ib_private.org_board_admin(board_id)) and code ~ '^[A-F0-9]{32}$' and expires_at<=now()+interval '30 days');
alter policy invite_remove on public.board_invites using(ib_private.board_role(board_id)='owner' or ib_private.org_board_admin(board_id));
create or replace function ib_private.section_ok(bid uuid,sec text) returns boolean language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and ib_private.board_role(bid) is not null and
 (ib_private.org_board_admin(bid) or not exists(select 1 from public.board_members m where m.board_id=bid and m.user_id=(select auth.uid()) and m.section_name is not null and m.section_name<>sec))
$$;
