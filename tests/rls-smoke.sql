DO $test$
DECLARE
 a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
 private_board uuid := gen_random_uuid(); shared_board uuid := gen_random_uuid(); pending_post uuid := gen_random_uuid(); wrong_post uuid := gen_random_uuid(); n integer;
BEGIN
 BEGIN
  insert into auth.users(id,email, aud, role) values
  (a,'ideaboard-qa-'||a||'@example.invalid','authenticated','authenticated'),
  (b,'ideaboard-qa-'||b||'@example.invalid','authenticated','authenticated'),
  (c,'ideaboard-qa-'||c||'@example.invalid','authenticated','authenticated');
  perform set_config('request.jwt.claim.sub',a::text,true);
  set local role authenticated;
  insert into public.boards(id,title,layout,color,visibility,sections) values (private_board,'QA private','Grid','#ffffff','private','["Ideas"]'),(shared_board,'QA shared','Grid','#ffffff','write','["Ideas"]');
  update public.boards set moderation=true where id=shared_board;
  reset role;
  perform set_config('request.jwt.claim.sub',b::text,true);
  set local role authenticated;
  select count(*) into n from public.boards where id=private_board;
  if n<>0 then raise exception 'Private board isolation failed'; end if;
  select count(*) into n from public.boards where id=shared_board;
  if n<>1 then raise exception 'Shared board access failed'; end if;
  begin
   insert into public.posts(id,board_id,section,color,status) values(wrong_post,shared_board,'Ideas','#ffffff','approved');
   raise exception 'Moderation bypass succeeded';
  exception when insufficient_privilege then null; end;
  insert into public.posts(id,board_id,section,color,status) values(pending_post,shared_board,'Ideas','#ffffff','pending');
  reset role;
  perform set_config('request.jwt.claim.sub',c::text,true);
  set local role authenticated;
  select count(*) into n from public.posts where id=pending_post;
  if n<>0 then raise exception 'Pending post exposed to another user'; end if;
  reset role;
  perform set_config('request.jwt.claim.sub',a::text,true);
  set local role authenticated;
  update public.posts set status='approved' where id=pending_post;
  if not found then raise exception 'Owner approval failed'; end if;
  update public.boards set frozen=true where id=shared_board;
  reset role;
  perform set_config('request.jwt.claim.sub',c::text,true);
  set local role authenticated;
  select count(*) into n from public.posts where id=pending_post;
  if n<>1 then raise exception 'Approved post visibility failed'; end if;
  begin
   insert into public.posts(id,board_id,section,color,status) values(wrong_post,shared_board,'Ideas','#ffffff','pending');
   raise exception 'Frozen board accepted post';
  exception when insufficient_privilege then null; end;
  reset role;
  raise exception using errcode='IB001',message='Rollback successful test data';
 EXCEPTION WHEN SQLSTATE 'IB001' THEN
  perform set_config('ideaboard.qa_result','PASS: private isolation, shared read, moderation bypass blocked, pending isolation, owner approval, approved visibility, frozen write blocked; fixtures rolled back',false);
 END;
END $test$;
select current_setting('ideaboard.qa_result',true) as result, (select count(*) from public.boards) as remaining_boards;
