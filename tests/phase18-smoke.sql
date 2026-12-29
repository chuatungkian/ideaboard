do $test$
declare a uuid:=gen_random_uuid(); w uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); iid uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); mid uuid:=gen_random_uuid(); code text; reader_code text;
begin
 begin
 insert into auth.users(id,email,aud,role) select x,x||'@example.invalid','authenticated','authenticated' from unnest(array[a,w,v,r]) x;
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections,comments) values(bid,'P18 QA','Columns','#ffffff','["A","B"]',true);
 insert into public.posts(id,board_id,section,title,body,color) values(pid,bid,'A','Original','Before','#ffffff');
 insert into public.personal_items(id,kind,title) values(iid,'note','Private');
 insert into public.workshop_sessions(id,board_id,section,title,stages) values(sid,bid,'A','Test','[{"title":"Ideas","minutes":5,"kind":"brainstorm","blind":true},{"title":"Vote","minutes":5,"kind":"vote","blind":false}]');
 update public.workshop_sessions set state='live',deadline=now()+interval '5 minutes',revision=1 where id=sid;
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','A') returning board_invites.code into code;
 insert into public.board_invites(board_id,role,section_name) values(bid,'reader','B') returning board_invites.code into reader_code;
 reset role;perform set_config('request.jwt.claim.sub',w::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',w,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(code);
 if exists(select 1 from public.personal_items where id=iid) then raise exception 'Private item leaked';end if;
 insert into public.workshop_entries(id,session_id,stage,kind,body) values(eid,sid,0,'idea','Blind');
 if not exists(select 1 from public.workshop_entries where id=eid) then raise exception 'Own blind entry missing';end if;
 insert into public.post_mentions(id,post_id,recipient_id) values(mid,pid,a);
 reset role;perform set_config('request.jwt.claim.sub',v::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',v,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(code);
 if exists(select 1 from public.workshop_entries where id=eid) or exists(select 1 from public.post_mentions where id=mid) then raise exception 'Blind entry or mention leaked';end if;
 reset role;perform set_config('request.jwt.claim.sub',r::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',r,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(reader_code);
 if exists(select 1 from public.workshop_sessions where id=sid) or exists(select 1 from public.workshop_entries where id=eid) then raise exception 'Cross-section leak';end if;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 if not exists(select 1 from public.workshop_entries where id=eid) then raise exception 'Facilitator entry missing';end if;
 update public.post_mentions set read_at=now() where id=mid;
 if not exists(select 1 from public.post_mentions where id=mid and read_at is not null) then raise exception 'Inbox update failed';end if;
 update public.workshop_sessions set revealed_stages=array[0],revision=2 where id=sid;
 update public.workshop_sessions set stage=1,deadline=now()+interval '5 minutes',revision=3 where id=sid;
 reset role;perform set_config('request.jwt.claim.sub',v::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',v,'is_anonymous',false)::text,true);set local role authenticated;
 if not exists(select 1 from public.workshop_entries where id=eid) then raise exception 'Revealed past stage not visible';end if;
 begin insert into public.workshop_entries(session_id,stage,kind,body) values(sid,0,'idea','Late');raise exception 'Late submission accepted';exception when insufficient_privilege then null;end;
 reset role;raise exception using errcode='IB001',message='rollback test fixtures';
 exception when sqlstate 'IB001' then null;end;
end $test$;
select 'Phase 17C/G/I private item, mention recipient, section and blind submission isolation passed' as result;
