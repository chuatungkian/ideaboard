-- Synthetic identities; all fixtures rolled back.
do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid(); cid uuid:=gen_random_uuid(); joincode text; totals jsonb;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(b,b||'@example.invalid','authenticated','authenticated'),(c,c||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections) values(bid,'QA phase 8','Columns','#ffffff','["A","B"]');
 insert into public.posts(id,board_id,section,title,color,poll,presentation) values(pid,bid,'A','Poll','#ffffff','["Yes","No"]','{"poll_mode":"multiple"}');
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','A') returning code into joincode;
 perform public.phase8_pulse(bid,'A','owner','{"activity":"viewing"}');
 perform public.phase8_interact(pid,'poll','[0,1]');
 insert into public.comments(id,post_id,author,body) values(cid,pid,'owner','first');
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(joincode);
 perform public.phase8_pulse(bid,'A','guest','{"activity":"typing","presenter":{"index":0}}');
 if exists(select 1 from public.board_presence where user_id=b and payload ? 'presenter') then raise exception 'Writer impersonated presenter';end if;
 if (select count(*) from public.board_presence where board_id=bid)<>2 then raise exception 'Presence not shared';end if;
 if exists(select 1 from public.post_interactions where user_id=a) then raise exception 'Private vote identities leaked';end if;
 perform public.phase8_interact(pid,'poll','[1]');totals:=public.phase8_totals(bid);
 if jsonb_array_length(totals)<>2 then raise exception 'Incorrect aggregate';end if;
 insert into public.comments(id,post_id,parent_id,author,body) values(gen_random_uuid(),pid,cid,'guest','reply');
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 update public.boards set presentation='{"classroom":{"status":"paused","reveal":false}}' where id=bid;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.posts where id=pid) then raise exception 'Hidden responses leaked';end if;
 begin insert into public.posts(id,board_id,section,color) values(gen_random_uuid(),bid,'A','#ffffff');raise exception using errcode='IB002',message='Paused session allowed write';exception when insufficient_privilege then null;end;
 reset role;perform set_config('request.jwt.claim.sub',c::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.board_presence where board_id=bid) or public.phase8_totals(bid)<>'[]'::jsonb then raise exception 'Cross-account data leak';end if;
 begin perform public.phase8_pulse(bid,'A','intruder','{}');raise exception using errcode='IB002',message='Uninvited access';exception when insufficient_privilege then null;end;
 reset role;raise exception using errcode='IB001',message='Rollback fixtures';
 exception when sqlstate 'IB001' then perform set_config('ideaboard.phase8_qa','PASS: scoped presence, presenter role enforcement, anonymous aggregates, parent replies, paused session, blind reveal, tenant isolation; fixtures rolled back',false);
 end;
end $test$;
select current_setting('ideaboard.phase8_qa',true) as result;
