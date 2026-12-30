do $test$
declare a uuid:=gen_random_uuid();w uuid:=gen_random_uuid();b uuid:=gen_random_uuid();p uuid:=gen_random_uuid();q uuid:=gen_random_uuid();code text;v jsonb;
begin
 begin
 insert into auth.users(id,email,aud,role) values(a,a||'@example.invalid','authenticated','authenticated'),(w,w||'@example.invalid','authenticated','authenticated');
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);set local role authenticated;
 insert into public.boards(id,title,layout,color,sections,presentation) values(b,'Phase 19 QA','Columns','#ffffff','["A","B"]','{"ideas19_rules":[{"enabled":true,"trigger":"created","condition":"contains","match":"test","action":"tag","value":"review"},{"enabled":true,"trigger":"created","condition":"any","action":"section","value":"B"},{"enabled":true,"trigger":"created","condition":"any","action":"assignee","value":"Team"}]}');
 insert into public.posts(id,board_id,section,title,body,color) values(p,b,'A','Test rule','Text','#ffffff') returning presentation into v;
 if not (v->'tags' ? 'review') or v->'ideas19_task'->>'assignee' is distinct from 'Team' or not exists(select 1 from public.posts where id=p and section='B') then raise exception 'Owner workflow failed';end if;
 insert into public.board_invites(board_id,role,section_name) values(b,'writer','A') returning board_invites.code into code;
 reset role;perform set_config('request.jwt.claim.sub',w::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',w,'is_anonymous',false)::text,true);set local role authenticated;perform public.join_board(code);
 insert into public.posts(id,board_id,section,title,body,color) values(q,b,'A','Test scoped','Text','#ffffff') returning presentation into v;
 if not (v->'tags' ? 'review') or not exists(select 1 from public.posts where id=q and section='A') then raise exception 'Workflow bypassed scope or failed tag';end if;
 reset role;raise exception using errcode='IB019',message='phase19 smoke rollback';
 exception when sqlstate 'IB019' then raise notice 'Phase 19 workflow owner, scoped writer and rollback passed';end;
end
$test$;
