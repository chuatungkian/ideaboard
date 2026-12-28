-- Rollback-only synthetic integration test.
begin;
do $test$
declare a uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); c text; legacy text:=upper(replace(gen_random_uuid()::text,'-',''));
begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(g,g||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color) values(bid,'QA blank','Columns','#ffffff');
 if (select sections from public.boards where id=bid)<>'[]'::jsonb then raise exception 'Board not blank'; end if;
 insert into public.visual_objects(id,board_id,section,kind) values(gen_random_uuid(),bid,'','note');
 update public.boards set sections='["Temporary"]' where id=bid;
 insert into public.posts(id,board_id,section,color) values(p,bid,'Temporary','#ffffff');
 insert into public.visual_objects(id,board_id,section,kind) values(v,bid,'Temporary','note');
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','Temporary') returning code into c;
 if c !~ '^[A-Z0-9]{8}$' then raise exception 'Wrong code format: %',c; end if;
 begin perform public.remove_board_section(bid,'Temporary');raise exception using errcode='IB001',message='Scoped invite not blocked';exception when raise_exception then null;end;
 reset role;perform set_config('request.jwt.claim.sub',g::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'is_anonymous',false)::text,true);set local role authenticated;
 if public.join_board(lower(c))<>bid then raise exception 'Short code failed';end if;
 begin perform public.remove_board_section(bid,'Temporary');raise exception using errcode='IB002',message='Writer deletion allowed';exception when insufficient_privilege then null;end;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 delete from public.board_invites where board_id=bid and code=c;
 begin perform public.remove_board_section(bid,'Temporary');raise exception using errcode='IB003',message='Scoped member not blocked';exception when raise_exception then null;end;
 update public.board_members set section_name=null where board_id=bid and user_id=g;
 perform public.remove_board_section(bid,'Temporary');
 if (select sections from public.boards where id=bid)<>'[]'::jsonb or not exists(select 1 from public.posts where id=p and section='') or not exists(select 1 from public.visual_objects where id=v and section='') then raise exception 'Content preservation failed';end if;
 insert into public.board_invites(board_id,role,code) values(bid,'reader',legacy);
 reset role;perform set_config('request.jwt.claim.sub',g::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'is_anonymous',false)::text,true);set local role authenticated;
 if public.join_board(legacy)<>bid then raise exception 'Legacy code failed';end if;
 reset role;
end $test$;
rollback;
select 'PASS: blank board, unsectioned canvas, safe section deletion, short and legacy codes' as result;
