-- Collections store references. Each reader's existing access determines which entries they can see.
create table public.knowledge_collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  organisation_id uuid references public.organisations(id) on delete cascade,
  team_board_id uuid references public.boards(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 100),
  description text not null default '' check (length(description) <= 500),
  created_at timestamptz not null default now()
);
create index knowledge_collections_owner_idx on public.knowledge_collections(owner_id);
create index knowledge_collections_org_idx on public.knowledge_collections(organisation_id);
create index knowledge_collections_team_idx on public.knowledge_collections(team_board_id);
alter table public.knowledge_collections enable row level security;
revoke all on public.knowledge_collections from public, anon, authenticated;
grant select, delete on public.knowledge_collections to authenticated;
grant insert (organisation_id, team_board_id, title, description),
  update (title, description) on public.knowledge_collections to authenticated;

create policy knowledge_collection_read on public.knowledge_collections for select to authenticated using (
  (organisation_id is null or ib_private.org_role(organisation_id) is not null)
  and case when team_board_id is null then owner_id = (select auth.uid())
    else ib_private.board_role(team_board_id) is not null
      and exists (select 1 from public.boards b where b.id = team_board_id and not b.archived
      and b.presentation->'recycle' is null) end
);
create policy knowledge_collection_create on public.knowledge_collections for insert to authenticated with check (
  owner_id = (select auth.uid())
  and (organisation_id is null or ib_private.org_role(organisation_id) is not null)
  and (team_board_id is null or (
    ib_private.board_role(team_board_id) in ('owner','admin')
    and exists (select 1 from public.boards b where b.id = team_board_id
      and b.organisation_id is not distinct from knowledge_collections.organisation_id and not b.archived
      and b.presentation->'recycle' is null)
  ))
);
create policy knowledge_collection_edit on public.knowledge_collections for update to authenticated using (
  (team_board_id is null and owner_id = (select auth.uid()))
  or ib_private.board_role(team_board_id) in ('owner','admin')
);
create policy knowledge_collection_remove on public.knowledge_collections for delete to authenticated using (
  (team_board_id is null and owner_id = (select auth.uid()))
  or ib_private.board_role(team_board_id) in ('owner','admin')
);

create table public.knowledge_collection_entries (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.knowledge_collections(id) on delete cascade,
  source_board_id uuid not null references public.boards(id) on delete cascade,
  source_kind text not null check (source_kind in ('board','post','document','decision','task')),
  source_id uuid not null,
  stage text not null check (stage in ('reference','discussion','decision','implementation','outcome')),
  created_at timestamptz not null default now(),
  unique(collection_id, source_kind, source_id, stage)
);
create index knowledge_collection_entries_board_idx on public.knowledge_collection_entries(source_board_id);
alter table public.knowledge_collection_entries enable row level security;
revoke all on public.knowledge_collection_entries from public, anon, authenticated;
grant select, delete on public.knowledge_collection_entries to authenticated;
grant insert (collection_id, source_board_id, source_kind, source_id, stage)
  on public.knowledge_collection_entries to authenticated;

create function ib_private.collection_source_visible(
  workspace_id uuid, bid uuid, kind text, sid uuid
) returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.boards b
    where b.id = bid and ib_private.board_role(bid) is not null
      and b.organisation_id is not distinct from workspace_id
      and not b.archived and b.presentation->'recycle' is null
      and case kind
        when 'board' then sid = b.id
        when 'post' then exists (select 1 from public.posts p where p.id = sid and p.board_id = b.id and not p.archived and ib_private.read_post(p.id))
        when 'document' then exists (select 1 from public.shared_documents d where d.id = sid and d.board_id = b.id and ib_private.section_ok(b.id,d.section))
        when 'task' then exists (select 1 from public.project_items t where t.id = sid and t.board_id = b.id and t.kind in ('task','milestone')
          and ib_private.read_post_row(b.id,t.section,t.user_id,'approved',null::timestamptz))
        when 'decision' then jsonb_typeof(b.presentation->'ideas19_decisions') = 'array'
          and (b.presentation->'ideas19_decisions') @> jsonb_build_array(jsonb_build_object('id', sid::text))
        else false end
  )
$$;
revoke all on function ib_private.collection_source_visible(uuid,uuid,text,uuid) from public, anon;
grant execute on function ib_private.collection_source_visible(uuid,uuid,text,uuid) to authenticated;

create policy knowledge_collection_entry_read on public.knowledge_collection_entries for select to authenticated using (
  exists (select 1 from public.knowledge_collections c where c.id = collection_id
    and ((c.team_board_id is null and c.owner_id = (select auth.uid()))
      or ib_private.board_role(c.team_board_id) is not null)
    and ib_private.collection_source_visible(c.organisation_id, source_board_id, source_kind, source_id))
);
create policy knowledge_collection_entry_create on public.knowledge_collection_entries for insert to authenticated with check (
  exists (select 1 from public.knowledge_collections c where c.id = collection_id
    and ((c.team_board_id is null and c.owner_id = (select auth.uid()))
      or ib_private.board_role(c.team_board_id) in ('owner','admin'))
    and ib_private.collection_source_visible(c.organisation_id, source_board_id, source_kind, source_id))
);
create policy knowledge_collection_entry_remove on public.knowledge_collection_entries for delete to authenticated using (
  exists (select 1 from public.knowledge_collections c where c.id = collection_id
    and ((c.team_board_id is null and c.owner_id = (select auth.uid()))
      or ib_private.board_role(c.team_board_id) in ('owner','admin')))
);
