-- Fix whole-row alias collision with posts.x and visual_objects.x columns.
-- RLS-preserving consolidated reads, row deltas, incremental text, and combined presence.
-- All exposed functions are SECURITY INVOKER; existing table policies remain authoritative.
create or replace function public.phase9h_sync(bid uuid default null, known jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare t text; predicate text; keyexpr text; kmap jsonb; ups jsonb; visible jsonb; removed jsonb; result jsonb:='{}'; board_visible boolean:=true;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501';end if;
 if jsonb_typeof(known) is distinct from 'object' or octet_length(known::text)>1500000 then raise exception 'Invalid sync manifest';end if;
 if bid is not null then select exists(select 1 from public.boards b where b.id=bid) into board_visible;end if;
 foreach t in array array['boards','posts','comments','reactions','board_members','board_invites','poll_votes','teacher_feedback','board_audit','visual_objects','organisations','org_members','org_invites','org_units','org_unit_members','org_folders','org_resources','org_roster','org_audit','org_board_versions','post_interactions'] loop
  if bid is not null and t in ('org_invites','org_units','org_folders','org_resources','org_roster','org_audit') then continue;end if;
  keyexpr:=case t when 'board_members' then 'ib_delta_row.board_id::text||'':''||ib_delta_row.user_id::text' when 'poll_votes' then 'ib_delta_row.post_id::text||'':''||ib_delta_row.user_id::text' when 'org_members' then 'ib_delta_row.organisation_id::text||'':''||ib_delta_row.user_id::text' when 'org_unit_members' then 'ib_delta_row.unit_id::text||'':''||ib_delta_row.user_id::text' else 'ib_delta_row.id::text' end;
  predicate:=case
   when t='boards' then 'ib_delta_row.id=$1'
   when t in ('posts','board_members','board_invites','board_audit','visual_objects','org_board_versions') then 'ib_delta_row.board_id=$1'
   when t in ('comments','reactions','poll_votes','teacher_feedback','post_interactions') then 'exists(select 1 from public.posts p where p.id=ib_delta_row.post_id and p.board_id=$1)'
   when t='organisations' then 'exists(select 1 from public.boards b where b.id=$1 and b.organisation_id=ib_delta_row.id)'
   when t in ('org_members','org_unit_members') then 'exists(select 1 from public.boards b where b.id=$1 and b.organisation_id=ib_delta_row.organisation_id) and ib_delta_row.user_id=auth.uid()'
   else 'false' end;
  kmap:=coalesce(known->t,'{}'::jsonb);if jsonb_typeof(kmap)<>'object' then kmap:='{}';end if;
  -- Only the fixed table/key/predicate whitelist above is interpolated. User inputs are bind parameters.
  execute format('select coalesce(jsonb_agg(jsonb_build_object(''key'',k,''hash'',h,''row'',r) order by k) filter(where $2->>k is distinct from h),''[]''::jsonb),coalesce(jsonb_object_agg(k,true),''{}''::jsonb) from (select k,r,md5(r::text) h from (select %s k,to_jsonb(ib_delta_row) r from public.%I ib_delta_row where $1 is null or ($3 and (%s))) a) q',keyexpr,t,predicate)
  into ups,visible using bid,kmap,board_visible;
  select coalesce(jsonb_agg(z order by z),'[]') into removed from jsonb_object_keys(kmap) z where not visible ? z;
  if bid is null or jsonb_array_length(ups)>0 or jsonb_array_length(removed)>0 then result=result||jsonb_build_object(t,jsonb_build_object('upserts',ups,'removed',removed));end if;
 end loop;
 return jsonb_build_object('version',1,'board_visible',board_visible,'tables',result);
end$$;
revoke execute on function public.phase9h_sync(uuid,jsonb) from public,anon;
grant execute on function public.phase9h_sync(uuid,jsonb) to authenticated;

