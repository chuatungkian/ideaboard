-- RLS-preserving consolidated reads, row deltas, incremental text, and combined presence.
-- All exposed functions are SECURITY INVOKER; existing table policies remain authoritative.
create function public.phase9h_sync(bid uuid default null, known jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare t text; predicate text; keyexpr text; kmap jsonb; ups jsonb; visible jsonb; removed jsonb; result jsonb:='{}'; board_visible boolean:=true;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501';end if;
 if jsonb_typeof(known) is distinct from 'object' or octet_length(known::text)>1500000 then raise exception 'Invalid sync manifest';end if;
 if bid is not null then select exists(select 1 from public.boards b where b.id=bid) into board_visible;end if;
 foreach t in array array['boards','posts','comments','reactions','board_members','board_invites','poll_votes','teacher_feedback','board_audit','visual_objects','organisations','org_members','org_invites','org_units','org_unit_members','org_folders','org_resources','org_roster','org_audit','org_board_versions','post_interactions'] loop
  if bid is not null and t in ('org_invites','org_units','org_folders','org_resources','org_roster','org_audit') then continue;end if;
  keyexpr:=case t when 'board_members' then 'x.board_id::text||'':''||x.user_id::text' when 'poll_votes' then 'x.post_id::text||'':''||x.user_id::text' when 'org_members' then 'x.organisation_id::text||'':''||x.user_id::text' when 'org_unit_members' then 'x.unit_id::text||'':''||x.user_id::text' else 'x.id::text' end;
  predicate:=case
   when t='boards' then 'x.id=$1'
   when t in ('posts','board_members','board_invites','board_audit','visual_objects','org_board_versions') then 'x.board_id=$1'
   when t in ('comments','reactions','poll_votes','teacher_feedback','post_interactions') then 'exists(select 1 from public.posts p where p.id=x.post_id and p.board_id=$1)'
   when t='organisations' then 'exists(select 1 from public.boards b where b.id=$1 and b.organisation_id=x.id)'
   when t in ('org_members','org_unit_members') then 'exists(select 1 from public.boards b where b.id=$1 and b.organisation_id=x.organisation_id) and x.user_id=auth.uid()'
   else 'false' end;
  kmap:=coalesce(known->t,'{}'::jsonb);if jsonb_typeof(kmap)<>'object' then kmap:='{}';end if;
  -- Only the fixed table/key/predicate whitelist above is interpolated. User inputs are bind parameters.
  execute format('select coalesce(jsonb_agg(jsonb_build_object(''key'',k,''hash'',h,''row'',r) order by k) filter(where $2->>k is distinct from h),''[]''::jsonb),coalesce(jsonb_object_agg(k,true),''{}''::jsonb) from (select k,r,md5(r::text) h from (select %s k,to_jsonb(x) r from public.%I x where $1 is null or ($3 and (%s))) a) q',keyexpr,t,predicate)
  into ups,visible using bid,kmap,board_visible;
  select coalesce(jsonb_agg(z order by z),'[]') into removed from jsonb_object_keys(kmap) z where not visible ? z;
  if bid is null or jsonb_array_length(ups)>0 or jsonb_array_length(removed)>0 then result=result||jsonb_build_object(t,jsonb_build_object('upserts',ups,'removed',removed));end if;
 end loop;
 return jsonb_build_object('version',1,'board_visible',board_visible,'tables',result);
end$$;
revoke execute on function public.phase9h_sync(uuid,jsonb) from public,anon;
grant execute on function public.phase9h_sync(uuid,jsonb) to authenticated;

-- The earlier presence trigger still strips restricted editor/presenter details.
alter policy presence_read on public.board_presence using(seen_at>now()-interval '45 seconds' and ib_private.section_ok(board_id,section));
create index if not exists phase9h_presence_board_seen on public.board_presence(board_id,seen_at);
create function public.phase9h_heartbeat(bid uuid,sec text,label text,details jsonb,previous text default '',with_totals boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare peers jsonb; stamp text; result jsonb;
begin
 perform public.phase8_pulse(bid,sec,label,details);
 select coalesce(jsonb_agg(to_jsonb(p)-'seen_at' order by p.user_id),'[]') into peers from public.board_presence p where p.board_id=bid and p.seen_at>now()-interval '45 seconds';
 stamp=md5(peers::text);
 result=jsonb_build_object('version',1,'count',jsonb_array_length(peers),'token',stamp);
 if previous is distinct from stamp then result=result||jsonb_build_object('peers',peers);end if;
 if with_totals then result=result||jsonb_build_object('totals',public.phase8_totals(bid));end if;
 return result;
end$$;
revoke execute on function public.phase9h_heartbeat(uuid,text,text,jsonb,text,boolean) from public,anon;
grant execute on function public.phase9h_heartbeat(uuid,text,text,jsonb,text,boolean) to authenticated;

create function public.phase9h_interact(pid uuid,items jsonb) returns boolean language plpgsql security invoker set search_path='' as $$
declare item record;
begin
 if jsonb_typeof(items) is distinct from 'object' or octet_length(items::text)>12000 then raise exception 'Invalid interaction batch';end if;
 for item in select key,value from jsonb_each(items) loop
  if item.key not in ('emoji','rank','rating','poll','bookmark','follow') then raise exception 'Invalid interaction';end if;
  perform public.phase8_interact(pid,item.key,item.value);
 end loop;
 return true;
end$$;
revoke execute on function public.phase9h_interact(uuid,jsonb) from public,anon;
grant execute on function public.phase9h_interact(uuid,jsonb) to authenticated;

-- Commit-ordered cursor: serialize writes per document before assigning a sequence.
-- Without this lock, a transaction with a lower sequence can commit after a later one.
create sequence ib_private.shared_text_sync_seq;
alter table public.shared_text_batches add column sync_seq bigint;
update public.shared_text_batches set sync_seq=nextval('ib_private.shared_text_sync_seq');
alter table public.shared_text_batches alter column sync_seq set not null;
create unique index shared_text_sync_doc on public.shared_text_batches(document_id,sync_seq);
create function ib_private.stamp_shared_text_seq() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.document_id::text,91));
 new.sync_seq=nextval('ib_private.shared_text_sync_seq');return new;
end$$;
revoke execute on function ib_private.stamp_shared_text_seq() from public,anon,authenticated;
create trigger phase9h_text_sequence before insert on public.shared_text_batches for each row execute function ib_private.stamp_shared_text_seq();

create function public.phase9h_text(did uuid,after_seq bigint default 0,incoming jsonb default '[]'::jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare d public.shared_documents; item jsonb; packet public.shared_text_batches; accepted jsonb:='[]'; changes jsonb; cursor bigint;
begin
 if after_seq<0 or jsonb_typeof(incoming) is distinct from 'array' or jsonb_array_length(incoming)>32 or octet_length(incoming::text)>1000000 then raise exception 'Invalid shared text sync';end if;
 select * into d from public.shared_documents where id=did;
 if not found then raise exception 'Shared document unavailable' using errcode='42501';end if;
 if jsonb_array_length(incoming)>0 then
  -- Keep lock ordering identical to the trigger, including retries.
  perform pg_advisory_xact_lock(hashtextextended(did::text,91));
  for item in select value from jsonb_array_elements(incoming) loop
   insert into public.shared_text_batches(id,document_id,board_id,user_id,operations) values((item->>'id')::uuid,d.id,d.board_id,auth.uid(),item->'operations') on conflict(id) do nothing;
   select * into packet from public.shared_text_batches where id=(item->>'id')::uuid and document_id=d.id and user_id=auth.uid();
   if not found or packet.operations is distinct from item->'operations' then raise exception 'Shared edit unavailable or conflicting';end if;
   accepted=accepted||jsonb_build_array(to_jsonb(packet));
  end loop;
 end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.sync_seq),'[]'),coalesce(max(x.sync_seq),after_seq) into changes,cursor from (select * from public.shared_text_batches where document_id=did and sync_seq>after_seq order by sync_seq limit 500) x;
 return jsonb_build_object('version',1,'rows',changes,'accepted',accepted,'cursor',cursor,'more',jsonb_array_length(changes)=500);
end$$;
revoke execute on function public.phase9h_text(uuid,bigint,jsonb) from public,anon;
grant execute on function public.phase9h_text(uuid,bigint,jsonb) to authenticated;
