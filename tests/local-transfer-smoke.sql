-- Synthetic fixtures, always rolled back.
do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); source uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid(); bid uuid; imported uuid; bundle jsonb; reply jsonb; n integer;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(b,b||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 bundle:=jsonb_build_object('board',jsonb_build_object('id',source,'title','Transfer QA','layout','Whiteboard','color','#ffffff','sections',jsonb_build_array('Ideas'),'visibility','write','frozen',true,'blind',true,'comments',false,'ai_enabled',true,'fields',jsonb_build_array('Topic'),'presentation',jsonb_build_object('gradient','#ffffff')),
 'posts',jsonb_build_array(jsonb_build_object('id',pid,'board_id',source,'section','Ideas','body','Original body','body_html','<b>Original body</b>','author','orionbanana','pinned',true,'status','pending','poll',jsonb_build_array('A','B'),'answers',jsonb_build_object('Topic','Q'),'publish_at','2030-01-01T00:00:00Z')),
 'comments',jsonb_build_array(jsonb_build_object('id','root','post_id',pid,'body','Comment','author','local label'),jsonb_build_object('id','reply','parent_id','root','post_id',pid,'body','Reply','author','local label')),
 'post_interactions',jsonb_build_array(jsonb_build_object('post_id',pid,'kind','bookmark','value',true)),
 'reactions',jsonb_build_array(jsonb_build_object('post_id',pid)),
 'poll_votes',jsonb_build_array(jsonb_build_object('post_id',pid,'choice',1)),
 'teacher_feedback',jsonb_build_array(jsonb_build_object('post_id',pid,'body','Feedback')),
 'visual_objects',jsonb_build_array(
 jsonb_build_object('id','a','board_id',source,'section','Ideas','kind','note','body','First'),
 jsonb_build_object('id','b','board_id',source,'section','Ideas','kind','note','body','Second'),
 jsonb_build_object('id','c','board_id',source,'section','Ideas','kind','connector','payload',jsonb_build_object('from','a','to','b','thickness',3))));
 reply:=public.transfer_local_board(bundle,false);bid:=(reply->>'board_id')::uuid;
 if bid is null or bid=source or (reply->>'already_imported')::boolean then raise exception 'Invalid transfer result';end if;
 if not exists(select 1 from public.boards where id=bid and owner_id=a and local_source_id=source and visibility='private' and frozen and blind and not comments and ai_enabled and fields ? 'Topic') then raise exception 'Board settings were not retained';end if;
 select id into imported from public.posts where board_id=bid and author='orionbanana' and body_html='<b>Original body</b>' and pinned and status='pending' and publish_at='2030-01-01T00:00:00Z';
 if imported is null or imported=pid then raise exception 'Post transfer failed';end if;
 if not exists(select 1 from public.comments where post_id=imported and body='Comment') or not exists(select 1 from public.reactions where post_id=imported) or not exists(select 1 from public.poll_votes where post_id=imported and choice=1) or not exists(select 1 from public.teacher_feedback where post_id=imported) then raise exception 'Related post content missing';end if;
 if not exists(select 1 from public.comments r join public.comments c on c.id=r.parent_id where r.post_id=imported and c.body='Comment' and r.body='Reply') or not exists(select 1 from public.post_interactions where post_id=imported and kind='bookmark' and value='true'::jsonb) then raise exception 'Phase 8 transfer missing';end if;
 if (select count(*) from public.visual_objects where board_id=bid)<>3 or not exists(select 1 from public.visual_objects edge join public.visual_objects node on node.id=(edge.payload->>'from')::uuid where edge.kind='connector' and edge.board_id=bid and node.board_id=bid and node.body='First') then raise exception 'Canvas remap failed';end if;
 reply:=public.transfer_local_board(bundle,true);if (reply->>'board_id')::uuid<>bid or not (reply->>'already_imported')::boolean then raise exception 'Duplicate prevention failed';end if;
 begin
 perform public.transfer_local_board(jsonb_build_object('board',jsonb_build_object('id',gen_random_uuid(),'title','Invalid transfer QA','layout','Grid'),'posts',jsonb_build_array(jsonb_build_object('id',pid,'board_id',gen_random_uuid()))),false);
 raise exception using errcode='IB002',message='Invalid transfer accepted';
 exception when raise_exception then null;end;
 if exists(select 1 from public.boards where title='Invalid transfer QA' and owner_id=a) then raise exception 'Partial transfer committed';end if;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.boards where id=bid) or exists(select 1 from public.posts where id=imported) then raise exception 'Private board leaked';end if;
 reply:=public.transfer_local_board(bundle,true);if (reply->>'board_id')::uuid=bid or not exists(select 1 from public.boards where id=(reply->>'board_id')::uuid and owner_id=b and visibility='write') then raise exception 'Per-account isolation or visibility choice failed';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',true)::text,true);
 begin perform public.transfer_local_board(bundle,false);raise exception using errcode='IB002',message='Guest transfer allowed';exception when insufficient_privilege then null;end;
 reset role;raise exception using errcode='IB001',message='Rollback fixtures';
 exception when sqlstate 'IB001' then perform set_config('ideaboard.transfer_qa','PASS: content, settings, comments, reactions, votes, feedback, canvas remapping, idempotency, rollback, account isolation, visibility choice, guest denial; fixtures rolled back',false);
 end;
end $test$;
select current_setting('ideaboard.transfer_qa',true) as result;
