-- Synthetic fixtures. The successful path deliberately rolls back the inner transaction.
do $test$
declare
  board_owner uuid := gen_random_uuid();
  reader uuid := gen_random_uuid();
  anchor uuid := gen_random_uuid();
  other_board uuid := gen_random_uuid();
  visible_post uuid := gen_random_uuid();
  restricted_post uuid := gen_random_uuid();
  other_post uuid := gen_random_uuid();
  pending_post uuid := gen_random_uuid();
  personal uuid;
  team uuid;
  frozen_copy uuid;
  live_view uuid;
  versions jsonb;
  result jsonb;
begin
  begin
    insert into auth.users(id,email) values
      (board_owner,board_owner::text||'@example.invalid'),(reader,reader::text||'@example.invalid');
    insert into public.boards(id,owner_id,title,visibility,sections,layout,color) values
      (anchor,board_owner,'Knowledge QA','private','["Discussion","Restricted"]','Columns','#ffffff'),
      (other_board,board_owner,'Other private board','private','["Discussion"]','Columns','#ffffff');
    insert into public.board_members(board_id,user_id,role,section_name) values (anchor,reader,'reader','Discussion');
    insert into public.posts(id,board_id,user_id,section,title,body,status,color) values
      (visible_post,anchor,board_owner,'Discussion','First source','Original words','approved','#ffffff'),
      (restricted_post,anchor,board_owner,'Restricted','Restricted source','Section content','approved','#ffffff'),
      (other_post,other_board,board_owner,'Discussion','Private cross-board source','Other content','approved','#ffffff'),
      (pending_post,anchor,board_owner,'Discussion','Pending source','Pending content','pending','#ffffff');
    select jsonb_object_agg(id,updated_at) into versions from public.posts
      where id in (visible_post,restricted_post,other_post,pending_post);

    perform set_config('request.jwt.claims',json_build_object('sub',board_owner,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    insert into public.knowledge_collections(title) values ('Personal') returning id into personal;
    insert into public.knowledge_collections(title,team_board_id) values ('Team',anchor) returning id into team;
    insert into public.knowledge_collection_entries(collection_id,source_board_id,source_kind,source_id,stage) values
      (personal,anchor,'post',visible_post,'discussion'),(team,anchor,'post',visible_post,'discussion'),
      (team,other_board,'post',other_post,'reference'),(team,anchor,'post',restricted_post,'reference');
    begin
      insert into public.knowledge_collection_entries(collection_id,source_board_id,source_kind,source_id,stage)
        values (team,anchor,'post',other_post,'decision');
      raise exception 'Collection accepted a reference with the wrong source board';
    exception when insufficient_privilege then null;
    end;

    insert into public.idea_publications(board_id,title,layout,theme,mode,source_ids,source_versions)
      values (anchor,'Snapshot','report','slate','snapshot',array[visible_post],versions) returning id into frozen_copy;
    insert into public.idea_publications(board_id,title,layout,theme,mode,source_ids,source_versions)
      values (anchor,'Live','deck','forest','live',array[visible_post,restricted_post],versions) returning id into live_view;
    begin
      insert into public.idea_publications(board_id,title,layout,theme,mode,source_ids,source_versions)
        values (anchor,'Wrong board','report','slate','snapshot',array[other_post],versions);
      raise exception 'A cross-board post was published';
    exception when invalid_parameter_value then null;
    end;
    begin
      insert into public.idea_publications(board_id,title,layout,theme,mode,source_ids,source_versions)
        values (anchor,'Pending content','report','slate','snapshot',array[pending_post],versions);
      raise exception 'A pending post was published';
    exception when invalid_parameter_value then null;
    end;
    update public.posts set body='Updated words' where id=visible_post;
    begin
      update public.idea_publications set title='Stale preview' where id=frozen_copy;
      raise exception 'A stale publishing preview was accepted';
    exception when invalid_parameter_value then null;
    end;

    perform set_config('request.jwt.claims',json_build_object('sub',reader,'role','authenticated')::text,true);
    if exists(select from public.knowledge_collections where id=personal)
      or not exists(select from public.knowledge_collections where id=team)
      or (select count(*) from public.knowledge_collection_entries where collection_id=team) <> 1
      then raise exception 'Collection readership exceeded source permissions'; end if;
    if exists(select from public.idea_publications where id in (live_view,frozen_copy))
      then raise exception 'Reader can see owner-only publication records'; end if;
    result := public.resolve_ideas_publication(live_view);
    if result is null or jsonb_array_length(result->'posts') <> 1 or result#>>'{posts,0,body}' <> 'Updated words'
      then raise exception 'Live publication did not honour the reader section or latest edit'; end if;

    execute 'reset role';
    perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    result := public.resolve_ideas_publication(frozen_copy);
    if result is null or result#>>'{posts,0,body}' <> 'Original words'
      or (result->'posts'->0) - 'title' - 'body' <> '{}'::jsonb
      then raise exception 'Snapshot was not immutable or returned unexpected metadata'; end if;
    if public.resolve_ideas_publication(live_view) is not null
      or has_table_privilege(current_user,'public.idea_publications','SELECT')
      then raise exception 'Anonymous visitor could read live or owner-only data'; end if;

    execute 'reset role';
    perform set_config('request.jwt.claims',json_build_object('sub',board_owner,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    update public.idea_publications set published=false where id=frozen_copy;
    if public.resolve_ideas_publication(frozen_copy) is not null then raise exception 'Unpublished link still resolves'; end if;

    execute 'reset role';
    delete from public.board_members where board_id=anchor and user_id=reader;
    perform set_config('request.jwt.claims',json_build_object('sub',reader,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    if public.resolve_ideas_publication(live_view) is not null
      or exists (select from public.knowledge_collections where id=team)
      then raise exception 'Revoked member retained link or collection access'; end if;
    raise exception using errcode='Z1901',message='Rollback knowledge and publishing fixtures';
  exception when sqlstate 'Z1901' then
    raise notice 'Knowledge and publishing permission checks passed; fixtures rolled back.';
  end;
end
$test$;
