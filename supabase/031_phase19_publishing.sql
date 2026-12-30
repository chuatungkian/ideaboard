-- Public snapshots and permission-checked live reports share one owner-managed registry.
create table public.idea_publications (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 140),
  intro text not null default '' check (length(intro) <= 1000),
  layout text not null check (layout in ('report','site','portfolio','deck')),
  theme text not null check (theme in ('slate','forest','plum')),
  navigation boolean not null default true,
  mode text not null check (mode in ('snapshot','live')),
  source_ids uuid[] not null check (cardinality(source_ids) between 1 and 40 and array_position(source_ids, null) is null),
  source_versions jsonb not null check (jsonb_typeof(source_versions) = 'object' and octet_length(source_versions::text) <= 6000),
  snapshot jsonb not null default '[]' check (jsonb_typeof(snapshot) = 'array' and octet_length(snapshot::text) < 700000),
  published boolean not null default true,
  updated_at timestamptz not null default now()
);
create index idea_publications_board_idx on public.idea_publications(board_id, updated_at desc);
create index idea_publications_owner_idx on public.idea_publications(owner_id);
alter table public.idea_publications enable row level security;
revoke all on public.idea_publications from public, anon, authenticated;
grant select on public.idea_publications to authenticated;
grant insert (board_id,title,intro,layout,theme,navigation,mode,source_ids,source_versions,published),
  update (title,intro,layout,theme,navigation,mode,source_ids,source_versions,published)
  on public.idea_publications to authenticated;
create policy idea_publication_owner_read on public.idea_publications for select to authenticated using (
  owner_id = (select auth.uid()) and ib_private.board_role(board_id) = 'owner'
);
create policy idea_publication_owner_create on public.idea_publications for insert to authenticated with check (
  owner_id = (select auth.uid()) and ib_private.board_role(board_id) = 'owner'
  and exists (select 1 from public.boards b where b.id = board_id and not b.archived and b.presentation->'recycle' is null)
);
create policy idea_publication_owner_update on public.idea_publications for update to authenticated using (
  owner_id = (select auth.uid()) and ib_private.board_role(board_id) = 'owner'
);

create function ib_private.idea_publication_capture()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare capture_count integer; content jsonb; versions_match boolean;
begin
  new.updated_at := clock_timestamp();
  -- Turning off a link must work even if its posts were deleted or changed.
  if tg_op = 'UPDATE' and not new.published then return new; end if;
  if not exists (select 1 from public.boards b where b.id = new.board_id
      and not b.archived and b.presentation->'recycle' is null) then
    raise exception 'Board unavailable' using errcode = '42501';
  end if;
  if (select count(distinct sid) from unnest(new.source_ids) sid) <> cardinality(new.source_ids) then
    raise exception 'Select each post once' using errcode = '22023';
  end if;
  select count(*),
      jsonb_agg(jsonb_build_object('title',left(p.title,250),'body',left(p.body,4000)) order by selected.position),
      bool_and((new.source_versions ->> p.id::text)::timestamptz is not distinct from p.updated_at)
    into capture_count, content, versions_match
    from unnest(new.source_ids) with ordinality selected(id,position)
    join public.posts p on p.id = selected.id and p.board_id = new.board_id
    where not p.archived and p.status = 'approved' and (p.publish_at is null or p.publish_at <= now());
  if capture_count <> cardinality(new.source_ids) or not coalesce(versions_match,false) then
    raise exception 'Selected posts changed or are unavailable. Open Publishing Studio again and review the preview.' using errcode = '22023';
  end if;
  new.snapshot := case when new.mode = 'snapshot' then content else '[]'::jsonb end;
  return new;
end
$$;
revoke all on function ib_private.idea_publication_capture() from public, anon, authenticated;
create trigger idea_publication_capture before insert or update on public.idea_publications
  for each row execute function ib_private.idea_publication_capture();

-- Only the narrow reader can cross RLS for a public snapshot; the schema is not exposed via PostgREST.
create schema ideas_publication_private;
revoke all on schema ideas_publication_private from public;
grant usage on schema ideas_publication_private to anon, authenticated;
create function ideas_publication_private.resolve(link_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare publication public.idea_publications%rowtype; content jsonb;
begin
  select p.* into publication
  from public.idea_publications p
  join public.boards b on b.id = p.board_id and b.owner_id = p.owner_id
  where p.id = link_id and p.published and not b.archived and b.presentation->'recycle' is null
    and (b.organisation_id is null or exists (
      select 1 from public.organisations o join public.org_members m on m.organisation_id = o.id
      where o.id = b.organisation_id and not o.archived and m.user_id = p.owner_id
        and m.role in ('owner','admin','teacher') and not m.suspended
        and (m.expires_at is null or m.expires_at > now())
    ));
  if not found then return null; end if;
  if publication.mode = 'snapshot' then
    content := publication.snapshot;
  else
    if auth.uid() is null or ib_private.board_role(publication.board_id) is null then return null; end if;
    select coalesce(jsonb_agg(jsonb_build_object('title',left(p.title,250),'body',left(p.body,4000))
        order by selected.position),'[]'::jsonb)
      into content
      from unnest(publication.source_ids) with ordinality selected(id,position)
      join public.posts p on p.id = selected.id and p.board_id = publication.board_id
      where not p.archived and p.status = 'approved' and (p.publish_at is null or p.publish_at <= now())
        and ib_private.read_post_row(p.board_id,p.section,p.user_id,p.status,p.publish_at);
  end if;
  return jsonb_build_object('title',publication.title,'intro',publication.intro,
    'layout',publication.layout,'theme',publication.theme,'navigation',publication.navigation,
    'mode',publication.mode,'posts',content);
end
$$;
revoke all on function ideas_publication_private.resolve(uuid) from public, anon, authenticated;
grant execute on function ideas_publication_private.resolve(uuid) to anon, authenticated;

create function public.resolve_ideas_publication(link_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select ideas_publication_private.resolve(link_id)
$$;
revoke all on function public.resolve_ideas_publication(uuid) from public, anon, authenticated;
grant execute on function public.resolve_ideas_publication(uuid) to anon, authenticated;
