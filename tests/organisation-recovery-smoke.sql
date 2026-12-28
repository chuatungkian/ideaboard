do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); oid uuid; sourceid uuid:=gen_random_uuid(); rid uuid; n integer; bundle jsonb;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(b,b||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 bundle=jsonb_build_object('format','ideaboard-org-export-v1',
 'boards',jsonb_build_array(jsonb_build_object('id',sourceid,'title','Recovered board','layout','Mind Map','color','#ffffff','sections',jsonb_build_array('Ideas'),'visibility','write','ai_enabled',true,'owner_id',b,'frozen',true)),
 'posts',jsonb_build_array(jsonb_build_object('board_id',sourceid,'section','Ideas','title','Recovered post','body','QA body','color','#ffffff','author','Historical label','media_path','foreign/path','user_id',b)),
 'visual_objects',jsonb_build_array(
 jsonb_build_object('id','node-a','board_id',sourceid,'section','Ideas','kind','node','x',0,'y',0,'w',100,'h',100,'z',1,'color','#ffffff','body','First','payload','{}'::jsonb),
 jsonb_build_object('id','node-b','board_id',sourceid,'section','Ideas','kind','node','x',110,'y',0,'w',100,'h',100,'z',2,'color','#ffffff','body','Second','payload','{}'::jsonb),
 jsonb_build_object('id','edge','board_id',sourceid,'section','Ideas','kind','connector','x',0,'y',0,'w',1,'h',1,'z',0,'color','#ffffff','payload',jsonb_build_object('from','node-a','to','node-b'))),
 'org_folders',jsonb_build_array(jsonb_build_object('id','folder-a','name','Recovered folder','kind','folder')),
 'org_resources',jsonb_build_array(jsonb_build_object('title','Recovered resource','kind','resource','body','QA')),
 'org_members',jsonb_build_array(jsonb_build_object('user_id',b,'role','owner')),'org_invites',jsonb_build_array(jsonb_build_object('code','secret')));
 oid=public.restore_organisation(bundle,'QA recovery');
 select id into rid from public.boards where organisation_id=oid;
 if rid is null or rid=sourceid then raise exception 'Invalid recovered board ID';end if;
 if not exists(select 1 from public.boards where id=rid and owner_id=a and visibility='private' and not ai_enabled and frozen) then raise exception 'Recovered settings or security defaults wrong';end if;
 if not exists(select 1 from public.posts where board_id=rid and user_id=a and media_path='' and body='QA body') then raise exception 'Recovered post missing or foreign media copied';end if;
 if (select count(*) from public.visual_objects where board_id=rid)<>3 then raise exception 'Canvas restoration failed';end if;
 if (select count(*) from public.org_members where organisation_id=oid)<>1 or exists(select 1 from public.org_invites where organisation_id=oid) then raise exception 'Recovery copied privileges';end if;
 begin perform public.restore_organisation(bundle||jsonb_build_object('posts',jsonb_build_array(jsonb_build_object('board_id','missing'))),'QA invalid recovery');raise exception using errcode='IB002',message='Invalid recovery accepted';exception when raise_exception then null;end;
 if exists(select 1 from public.organisations where name='QA invalid recovery' and owner_id=a) then raise exception 'Partial recovery committed';end if;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.boards where id=rid) or exists(select 1 from public.organisations where id=oid) then raise exception 'Recovery cross-tenant leak';end if;
 reset role;raise exception using errcode='IB001',message='Rollback QA fixtures';
 exception when sqlstate 'IB001' then perform set_config('ideaboard.recovery_qa','PASS: fresh private tenant, remapped board/canvas IDs, preserved content, omitted privileges/media/AI, atomic rejection, cross-tenant isolation; fixtures rolled back',false);
 end;
end $test$;
select current_setting('ideaboard.recovery_qa',true) as result;
