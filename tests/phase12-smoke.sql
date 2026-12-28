do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); doc uuid:=gen_random_uuid(); code text; reader_code text;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(b,b||'@example.invalid','authenticated','authenticated'),(c,c||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections) values(bid,'P12 QA','Columns','#ffffff','["A","B"]');
 insert into public.shared_documents(id,board_id,section,title) values(doc,bid,'A','Shared');
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','A') returning board_invites.code into code;
 insert into public.board_invites(board_id,role,section_name) values(bid,'reader','B') returning board_invites.code into reader_code;
 update public.boards set title='P12 QA changed' where id=bid;
 if not exists(select 1 from public.board_setting_versions where board_id=bid and snapshot->>'title'='P12 QA') then raise exception 'Version missing';end if;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(code);
 insert into public.shared_doc_events(document_id,kind,payload) values(doc,'comment','{"text":"Review"}');
 insert into public.shared_doc_presence(document_id,cursor_id) values(doc,'');
 insert into public.visual_pointer_presence(board_id,section,x,y) values(bid,'A',10,20);
 if not exists(select 1 from public.shared_doc_events where document_id=doc) then raise exception 'Writer event not readable';end if;
 if exists(select 1 from public.board_setting_versions where board_id=bid) then raise exception 'Writer sees settings history';end if;
 reset role;perform set_config('request.jwt.claim.sub',c::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(reader_code);
 if exists(select 1 from public.shared_doc_events where document_id=doc) or exists(select 1 from public.shared_doc_presence where document_id=doc) or exists(select 1 from public.visual_pointer_presence where board_id=bid) then raise exception 'Cross-section content leak';end if;
 begin insert into public.shared_doc_events(document_id,kind,payload) values(doc,'comment','{}');raise exception using errcode='IB002',message='Unauthorised comment';exception when insufficient_privilege then null;end;
 begin insert into public.visual_pointer_presence(board_id,section,x,y) values(bid,'A',1,2);raise exception using errcode='IB002',message='Unauthorised pointer';exception when insufficient_privilege then null;end;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 if not exists(select 1 from public.shared_doc_events where document_id=doc) or not exists(select 1 from public.shared_doc_presence where document_id=doc) or not exists(select 1 from public.visual_pointer_presence where board_id=bid) then raise exception 'Manager cannot see allowed collaboration';end if;
 reset role;raise exception using errcode='IB001',message='Rollback fixtures';
 exception when sqlstate 'IB001' then perform set_config('ideaboard.phase12_qa','PASS: document events, presence, pointer isolation, history and rollback',false);
 end;
end $test$;
select current_setting('ideaboard.phase12_qa',true) result;
