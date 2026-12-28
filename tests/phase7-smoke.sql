begin;
do $test$
declare a uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid(); code text; path text;
begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(g,g||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections) values(bid,'QA phase 7','Columns','#ffffff','["Ideas","Next"]'),(other,'QA private','Columns','#ffffff','[]');
 path:=bid||'/'||a||'/test.png';
 insert into public.posts(id,board_id,section,color,body_html,attachments) values(pid,bid,'Ideas','#ffffff','<strong>QA</strong>',jsonb_build_array(jsonb_build_object('media_path',path,'media_name','test.png','media_type','image/png')));
 perform public.rename_board_section(bid,'Ideas','Discussion');
 if not exists(select 1 from public.posts where id=pid and section='Discussion') then raise exception 'Rename did not preserve post';end if;
 insert into public.board_invites(board_id,role) values(bid,'writer') returning board_invites.code into code;
 reset role;
 insert into storage.objects(bucket_id,name) values('ideaboard-media',path);
 perform set_config('request.jwt.claim.sub',g::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(code);
 if not exists(select 1 from public.posts where id=pid) or not exists(select 1 from storage.objects where name=path) then raise exception 'Guest cannot view published attachment';end if;
 if exists(select 1 from public.boards where id=other) then raise exception 'Private board leaked';end if;
 begin perform public.rename_board_section(bid,'Discussion','Unauthorized');raise exception 'Guest could rename';exception when insufficient_privilege then null;end;
 begin insert into public.posts(board_id,section,color,attachments) values(bid,'Discussion','#ffffff',jsonb_build_array(jsonb_build_object('media_path',path)));raise exception 'Guest can reference another uploader';exception when raise_exception then if SQLERRM not in ('Invalid attachment path','Invalid media ownership') then raise;end if;end;
 begin insert into public.posts(board_id,section,color,media_path) values(bid,'Discussion','#ffffff',path);raise exception 'Guest can reference another uploader through legacy media';exception when raise_exception then if SQLERRM not in ('Invalid attachment path','Invalid media ownership') then raise;end if;end;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 update public.posts set archived=true where id=pid;
 reset role;perform set_config('request.jwt.claim.sub',g::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',g,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.posts where id=pid) or exists(select 1 from storage.objects where name=path) then raise exception 'Archived post or private media leaked';end if;
 reset role;
end $test$;
rollback;
select 'PASS: section rename, guest restrictions, private board and archived attachment isolation' as result;
