DO $test$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); alpha uuid:=gen_random_uuid(); beta uuid:=gen_random_uuid(); ownpost uuid:=gen_random_uuid(); code1 text; code2 text; n integer;
BEGIN
 BEGIN
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(b,b||'@example.invalid','authenticated','authenticated'),(c,c||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true); set local role authenticated;
 insert into public.boards(id,title,layout,color,visibility,sections,blind) values(bid,'QA classroom','Columns','#ffffff','private','["Alpha","Beta"]',true);
 insert into public.posts(id,board_id,section,title,color,poll) values(alpha,bid,'Alpha','Teacher poll','#ffffff','["One","Two"]'),(beta,bid,'Beta','Other group','#ffffff','[]');
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','Alpha') returning code into code1;
 insert into public.board_invites(board_id,role,section_name) values(bid,'reader','Alpha') returning code into code2;
 reset role; perform set_config('request.jwt.claim.sub',b::text,true); set local role authenticated;
 if public.join_board(code1)<>bid then raise exception 'Join failed';end if;
 select count(*) into n from public.posts where board_id=bid; if n<>0 then raise exception 'Blind submission leak';end if;
 begin insert into public.posts(id,board_id,section,color) values(gen_random_uuid(),bid,'Beta','#ffffff');raise exception 'Group bypass';exception when insufficient_privilege then null;end;
 insert into public.posts(id,board_id,section,color) values(ownpost,bid,'Alpha','#ffffff');
 select count(*) into n from public.posts where board_id=bid; if n<>2 then raise exception 'Blind reveal or group isolation failed';end if;
 insert into public.poll_votes(post_id,choice) values(alpha,0);
 update public.poll_votes set choice=1 where post_id=alpha; if not found then raise exception 'Vote change failed';end if;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);set local role authenticated;
 insert into public.teacher_feedback(post_id,body) values(ownpost,'Private comment');
 select count(*) into n from public.board_audit where board_id=bid; if n<6 then raise exception 'Audit records missing';end if;
 reset role;perform set_config('request.jwt.claim.sub',c::text,true);set local role authenticated;
 perform public.join_board(code2);
 select count(*) into n from public.teacher_feedback where post_id=ownpost; if n<>0 then raise exception 'Private feedback leak';end if;
 begin insert into public.posts(id,board_id,section,color) values(gen_random_uuid(),bid,'Alpha','#ffffff');raise exception 'Reader wrote post';exception when insufficient_privilege then null;end;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);set local role authenticated;
 select count(*) into n from public.teacher_feedback where post_id=ownpost; if n<>1 then raise exception 'Feedback unavailable to recipient';end if;
 reset role;raise exception using errcode='IB001',message='Rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'IB001' THEN
 perform set_config('ideaboard.classroom_qa','PASS: invitation, blind reveal, breakout isolation, reader enforcement, vote change, feedback privacy, audit; fixtures rolled back',false);
 END;
END $test$;
select current_setting('ideaboard.classroom_qa',true) as result,(select count(*) from public.boards) as remaining_boards;
