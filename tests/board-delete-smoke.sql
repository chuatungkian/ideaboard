-- Synthetic fixtures only; transaction is rolled back.
begin;
do $test$
declare a uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); keep uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); vo uuid:=gen_random_uuid(); c text;
begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(g,g||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color) values(bid,'QA delete only','Columns','#ffffff'),(keep,'QA keep','Columns','#ffffff');
 insert into public.posts(id,board_id,section,color) values(p,bid,'','#ffffff');
 insert into public.comments(id,post_id,author,body) values(gen_random_uuid(),p,'QA','Test');
 insert into public.visual_objects(id,board_id,section,kind) values(vo,bid,'','note');
 insert into public.board_invites(board_id,role) values(bid,'admin') returning code into c;
 reset role;perform set_config('request.jwt.claim.sub',g::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(c);
 delete from public.boards where id=bid;
 if found then raise exception 'Non-owner delegated admin could delete a board';end if;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 delete from public.boards where id=bid;
 if not found then raise exception 'Owner deletion denied';end if;
 reset role;
 if exists(select 1 from public.boards where id=bid) or exists(select 1 from public.posts where id=p) or exists(select 1 from public.comments where post_id=p) or exists(select 1 from public.visual_objects where id=vo) or exists(select 1 from public.board_members where board_id=bid) or exists(select 1 from public.board_invites where board_id=bid) then raise exception 'Board cascade incomplete';end if;
 if not exists(select 1 from public.boards where id=keep) then raise exception 'Unrelated board removed';end if;
end $test$;
rollback;
select 'PASS: owner board deletion, delegated admin blocked, dependent records removed, unrelated board preserved' as result;
