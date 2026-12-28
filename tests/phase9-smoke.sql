do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); tid uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); vid uuid:=gen_random_uuid(); joincode text; joincode2 text; stamp timestamptz;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(b,b||'@example.invalid','authenticated','authenticated'),(c,c||'@example.invalid','authenticated','authenticated'),(d,d||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections) values(bid,'QA 9','Whiteboard','#ffffff','["A","B"]');
 insert into public.learning_tasks(id,board_id,section,title,kind,rubric) values(tid,bid,'A','Exit','exit','[{"label":"Clarity","weight":2}]');
 insert into public.visual_objects(id,board_id,section,kind) values(vid,bid,'A','note') returning updated_at into stamp;
 perform public.phase9_visual_batch(bid,jsonb_build_array(jsonb_build_object('id',vid,'expected',stamp,'patch',jsonb_build_object('x',80))));
 if not exists(select 1 from public.visual_objects where id=vid and x=80) then raise exception 'Batch did not update';end if;
 if (select count(*) from public.visual_versions where object_id=vid)<>2 then raise exception 'Missing snapshots';end if;
 begin perform public.phase9_visual_batch(bid,jsonb_build_array(jsonb_build_object('id',vid,'expected',stamp,'patch',jsonb_build_object('x',99)),jsonb_build_object('id',gen_random_uuid(),'expected',stamp,'patch',jsonb_build_object('x',12))));raise exception using errcode='IB002',message='Invalid batch succeeded';exception when raise_exception then null;end;
 if not exists(select 1 from public.visual_objects where id=vid and x=80) then raise exception 'Batch was not atomic';end if;
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','A') returning board_invites.code into joincode;
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','B') returning board_invites.code into joincode2;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(joincode);
 insert into public.learning_entries(id,task_id,board_id,display_name,body) values(eid,tid,bid,'Student','Private answer');
 if exists(select 1 from public.visual_versions where object_id=vid) then raise exception 'Writer saw private object history';end if;
 begin insert into public.learning_feedback(entry_id,board_id,body) values(eid,bid,'Forged');raise exception using errcode='IB002',message='Student forged feedback';exception when insufficient_privilege then null;end;
 reset role;perform set_config('request.jwt.claim.sub',c::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(joincode2);
 if exists(select 1 from public.learning_tasks where id=tid) or exists(select 1 from public.learning_entries where id=eid) then raise exception 'Cross-section data leak';end if;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 if not exists(select 1 from public.learning_entries where id=eid) then raise exception 'Teacher cannot assess';end if;
 insert into public.learning_feedback(entry_id,board_id,body,scores) values(eid,bid,'Good reflection','{"0":4}');
 update public.learning_tasks set closed=true where id=tid;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 if not exists(select 1 from public.learning_feedback where entry_id=eid) then raise exception 'Student did not receive feedback';end if;
 begin insert into public.learning_entries(task_id,board_id,display_name,body) values(tid,bid,'Student','Late');raise exception using errcode='IB002',message='Closed task accepted answer';exception when insufficient_privilege then null;end;
 reset role;perform set_config('request.jwt.claim.sub',d::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',d,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.learning_tasks where id=tid) or exists(select 1 from public.learning_feedback where entry_id=eid) or exists(select 1 from public.visual_versions where object_id=vid) then raise exception 'Uninvited access';end if;
 reset role;raise exception using errcode='IB001',message='Rollback fixtures';
 exception when sqlstate 'IB001' then perform set_config('ideaboard.phase9_qa','PASS: private submissions and grades, section isolation, uninvited isolation, teacher-only grades, closed tasks, atomic visual batch and version history; fixtures rolled back',false);
 end;
end $test$;
select current_setting('ideaboard.phase9_qa',true) result;
