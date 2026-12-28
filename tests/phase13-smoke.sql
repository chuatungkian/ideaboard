do $test$
declare a uuid:=gen_random_uuid(); w uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); p1 uuid:=gen_random_uuid(); p2 uuid:=gen_random_uuid(); t1 uuid:=gen_random_uuid(); t2 uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); code text; reader_code text;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(w,w||'@example.invalid','authenticated','authenticated'),(r,r||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections) values(bid,'P13 QA','Columns','#ffffff','["A","B"]');
 insert into public.posts(id,board_id,section,title,color) values(p1,bid,'A','Source','#ffffff'),(p2,bid,'A','Target','#ffffff');
 insert into public.project_items(id,board_id,section,kind,title) values(t1,bid,'A','task','Task A'),(t2,bid,'A','task','Task B');
 update public.project_items set dependencies=array[t1] where id=t2;
 begin update public.project_items set dependencies=array[t2] where id=t1;raise exception using errcode='IB002', message='Circular dependency accepted';exception when raise_exception then if sqlerrm<>'Circular dependency' then raise;end if;end;
 insert into public.knowledge_edges(source_post,target_post) values(p1,p2);
 insert into public.board_forms(id,board_id,section,title,published,anonymous,questions) values(f,bid,'A','QA form',true,true,'[{"id":"choice","title":"Choose","type":"choice","options":["yes","no"],"required":true},{"id":"detail","title":"Detail","type":"text","required":true,"when":{"id":"choice","equals":"yes"}}]');
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','A') returning board_invites.code into code;
 insert into public.board_invites(board_id,role,section_name) values(bid,'reader','B') returning board_invites.code into reader_code;
 reset role;perform set_config('request.jwt.claim.sub',w::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',w,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(code);
 if not exists(select 1 from public.project_items where id=t1) or not exists(select 1 from public.knowledge_edges where source_post=p1) then raise exception 'Writer cannot see section content';end if;
 perform public.phase13_submit_form(f,'{"choice":"yes","detail":"OK"}');
 begin perform public.phase13_submit_form(f,'{"choice":"yes"}');raise exception using errcode='IB002',message='Invalid form accepted';exception when raise_exception then if sqlerrm<>'Required question missing' then raise;end if;end;
 if exists(select 1 from public.form_responses where form_id=f) then raise exception 'Anonymous response leaked to writer';end if;
 reset role;perform set_config('request.jwt.claim.sub',r::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',r,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(reader_code);
 if exists(select 1 from public.project_items where id=t1) or exists(select 1 from public.knowledge_edges where source_post=p1) or exists(select 1 from public.board_forms where id=f) or exists(select 1 from public.form_responses where form_id=f) then raise exception 'Cross-section leak';end if;
 begin perform public.phase13_submit_form(f,'{"choice":"no"}');raise exception using errcode='IB002',message='Cross-section submit accepted';exception when raise_exception then if sqlerrm<>'Form unavailable' then raise;end if;end;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 if (select count(*) from public.form_responses where form_id=f and user_id is null)<>1 then raise exception 'Anonymous response missing';end if;
 reset role;raise exception using errcode='IB001',message='Rollback fixtures';
 exception when sqlstate 'IB001' then perform set_config('ideaboard.phase13_qa','PASS: task cycles, knowledge links, anonymous responses, branching, cross-section isolation',false);
 end;
end $test$;
select current_setting('ideaboard.phase13_qa',true) result;
