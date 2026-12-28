do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); doc uuid:=gen_random_uuid(); opid uuid:=gen_random_uuid(); jcode text;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(b,b||'@example.invalid','authenticated','authenticated'),(c,c||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections) values(bid,'QA CRDT','Columns','#ffffff','["A","B"]');
 insert into public.shared_documents(id,board_id,section,title) values(doc,bid,'A','Shared');
 insert into public.board_invites(board_id,role,section_name) values(bid,'writer','A') returning code into jcode;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 perform public.join_board(jcode);
 insert into public.shared_text_batches(id,document_id,board_id,operations) values(opid,doc,bid,jsonb_build_array(jsonb_build_object('type','i','id',opid||':0','after','','clock',1,'char','A')));
 if not exists(select 1 from public.shared_text_batches where id=opid) then raise exception 'Writer cannot load own batch';end if;
 begin insert into public.shared_text_batches(id,document_id,board_id,operations) values(gen_random_uuid(),doc,bid,'[{"type":"i","id":"forged","after":"","clock":1,"char":"A"}]');raise exception using errcode='IB002',message='Forged op accepted';exception when raise_exception then null;end;
 reset role;perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 if not exists(select 1 from public.shared_text_batches where id=opid) then raise exception 'Manager cannot see collaborator operations';end if;
 update public.boards set presentation='{"classroom":{"status":"paused","reveal":false}}' where id=bid;
 reset role;perform set_config('request.jwt.claim.sub',b::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.shared_text_batches where id=opid) then raise exception 'Hidden document operations leaked';end if;
 begin insert into public.shared_text_batches(id,document_id,board_id,operations) values(gen_random_uuid(),doc,bid,jsonb_build_array(jsonb_build_object('type','d','id',opid||':0')));raise exception using errcode='IB002',message='Paused write succeeded';exception when insufficient_privilege then null;end;
 reset role;perform set_config('request.jwt.claim.sub',c::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'is_anonymous',false)::text,true);set local role authenticated;
 if exists(select 1 from public.shared_documents where id=doc) or exists(select 1 from public.shared_text_batches where id=opid) then raise exception 'Uninvited document leak';end if;
 reset role;raise exception using errcode='IB001',message='Rollback fixtures';
 exception when sqlstate 'IB001' then perform set_config('ideaboard.crdt_qa','PASS: shared text authorised operations, forged-ID rejection, pause and reveal gates, unrelated account isolation; fixtures rolled back',false);
 end;
end $test$;
select current_setting('ideaboard.crdt_qa',true) result;
