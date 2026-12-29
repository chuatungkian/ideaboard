do $test$
declare a uuid:=gen_random_uuid(); w uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); rid uuid:=gen_random_uuid(); code text; reader_code text; base timestamptz; n integer;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(w,w||'@example.invalid','authenticated','authenticated'),(r,r||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections,comments) values(bid,'P17 QA','Columns','#ffffff','["A","B"]',true);
 insert into public.posts(id,board_id,section,title,body,color) values(pid,bid,'A','Original','Before','#ffffff');
 update public.posts set body='After' where id=pid returning updated_at into base;
 if not exists(select 1 from public.post_text_versions where post_id=pid and body='Before') then raise exception 'Version missing';end if;
 insert into public.decision_sessions(id,board_id,section,title,mode,options) values(sid,bid,'A','Test','dot','["One","Two"]');
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','A') returning board_invites.code into code;
 insert into public.board_invites(board_id,role,section_name) values(bid,'reader','B') returning board_invites.code into reader_code;
 reset role;perform set_config('request.jwt.claim.sub',w::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',w,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(code);
 insert into public.post_review_items(id,post_id,kind,note,proposed_body,base_updated_at) values(rid,pid,'suggestion','Review','Accepted',base);
 insert into public.decision_ballots(session_id,scores) values(sid,'[3,2]');
 insert into public.decision_contributions(session_id,category,body) values(sid,0,'Test rationale');
 update public.decision_contributions set category=1 where session_id=sid;
 if not exists(select 1 from public.decision_contributions where session_id=sid and category=1) then raise exception 'Contribution regroup failed';end if;
 begin update public.decision_ballots set scores='[5,5]' where session_id=sid;raise exception using errcode='IB002', message='Invalid ballot accepted';exception when raise_exception then if sqlerrm<>'Five vote limit' then raise;end if;end;
 if exists(select 1 from public.post_text_versions where post_id=pid) then raise exception 'Writer can read private versions';end if;
 begin perform public.p17_accept_suggestion(rid);raise exception using errcode='IB002',message='Writer accepted suggestion';exception when raise_exception then if sqlerrm not in ('Review permission denied','Suggestion unavailable') then raise;end if;end;
 reset role;perform set_config('request.jwt.claim.sub',r::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',r,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(reader_code);
 if exists(select 1 from public.decision_sessions where id=sid) or exists(select 1 from public.decision_ballots where session_id=sid) or exists(select 1 from public.decision_contributions where session_id=sid) or exists(select 1 from public.post_review_items where id=rid) or exists(select 1 from public.post_text_versions where post_id=pid) then raise exception 'Cross-section leak';end if;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.p17_accept_suggestion(rid);
 if not exists(select 1 from public.posts where id=pid and body='Accepted') or not exists(select 1 from public.post_review_items where id=rid and state='accepted') then raise exception 'Atomic acceptance failed';end if;
 update public.decision_sessions set closed=true where id=sid;
 reset role;raise exception using errcode='IB001',message='rollback test fixtures';
 exception when sqlstate 'IB001' then null;end;
end $test$;
select 'Phase 17 RLS, history, suggestion approval and ballot limits passed' as result;
