-- Phase 6A–G: tenant boundaries, collaboration directories and governance.
-- Existing personal boards retain their previous access rules.
create table public.organisations(
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 150),
 owner_id uuid not null references auth.users(id), allow_guests boolean not null default false,
 allow_ai boolean not null default false, retention_days integer not null default 365 check(retention_days between 30 and 3650),
 archived boolean not null default false, created_at timestamptz not null default now()
);
create table public.org_members(
 organisation_id uuid not null references public.organisations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','admin','teacher','member','guest')),
 display_name text not null default '' check(length(display_name)<=150),
 suspended boolean not null default false, expires_at timestamptz, created_at timestamptz not null default now(),
 primary key(organisation_id,user_id)
);
create table public.org_invites(
 id uuid primary key default gen_random_uuid(), organisation_id uuid not null references public.organisations(id) on delete cascade,
 code text not null unique default replace(gen_random_uuid()::text,'-','') check(code ~ '^[a-f0-9]{32}$'),
 role text not null check(role in ('admin','teacher','member','guest')), expires_at timestamptz not null default now()+interval '7 days',
 created_at timestamptz not null default now()
);
create table public.org_units(
 id uuid primary key default gen_random_uuid(), organisation_id uuid not null references public.organisations(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 150), kind text not null check(kind in ('department','team','class','breakout','community')),
 created_at timestamptz not null default now(), unique(organisation_id,id)
);
create table public.org_unit_members(
 organisation_id uuid not null, unit_id uuid not null, user_id uuid not null,
 primary key(unit_id,user_id), foreign key(organisation_id,unit_id) references public.org_units(organisation_id,id) on delete cascade,
 foreign key(organisation_id,user_id) references public.org_members(organisation_id,user_id) on delete cascade
);
create table public.org_folders(
 id uuid primary key default gen_random_uuid(), organisation_id uuid not null references public.organisations(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 150), kind text not null default 'folder' check(kind in ('folder','collection')),
 created_at timestamptz not null default now(), unique(organisation_id,id)
);
create table public.org_resources(
 id uuid primary key default gen_random_uuid(), organisation_id uuid not null references public.organisations(id) on delete cascade,
 kind text not null check(kind in ('resource','template','activity','decision','action','community')),
 title text not null check(length(trim(title)) between 1 and 200), body text not null default '' check(length(body)<=20000),
 status text not null default 'open' check(status in ('open','done','archived')), due_at timestamptz,
 author_id uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now()
);
create table public.org_roster(
 id uuid primary key default gen_random_uuid(), organisation_id uuid not null, unit_id uuid not null,
 display_name text not null check(length(trim(display_name)) between 1 and 150),
 foreign key(organisation_id,unit_id) references public.org_units(organisation_id,id) on delete cascade,
 unique(unit_id,display_name)
);
create table public.org_audit(
 id uuid primary key default gen_random_uuid(), organisation_id uuid not null references public.organisations(id) on delete cascade,
 actor_id uuid, action text not null, entity_id text, created_at timestamptz not null default now()
);
alter table public.boards add column organisation_id uuid references public.organisations(id),
 add column folder_id uuid, add column unit_id uuid,
 add constraint board_org_folder foreign key(organisation_id,folder_id) references public.org_folders(organisation_id,id),
 add constraint board_org_unit foreign key(organisation_id,unit_id) references public.org_units(organisation_id,id),
 add constraint board_org_scope check(organisation_id is not null or (folder_id is null and unit_id is null));
create table public.org_board_versions(
 id uuid primary key default gen_random_uuid(), organisation_id uuid not null references public.organisations(id) on delete cascade,
 board_id uuid not null references public.boards(id) on delete cascade, actor_id uuid,
 snapshot jsonb not null, created_at timestamptz not null default now()
);
create index org_members_user_idx on public.org_members(user_id,organisation_id);
create index boards_organisation_idx on public.boards(organisation_id);
create index boards_folder_idx on public.boards(organisation_id,folder_id);
create index boards_unit_idx on public.boards(organisation_id,unit_id);
create index org_unit_member_user_idx on public.org_unit_members(organisation_id,user_id);
create index org_audit_tenant_idx on public.org_audit(organisation_id,created_at desc);
create index org_versions_tenant_idx on public.org_board_versions(organisation_id,board_id,created_at desc);
create index org_invites_tenant_idx on public.org_invites(organisation_id);
create index org_resources_tenant_idx on public.org_resources(organisation_id);
create index org_roster_tenant_idx on public.org_roster(organisation_id,unit_id);

create function ib_private.org_member_role(oid uuid) returns text language sql stable security definer set search_path='' as $$
 select m.role from public.org_members m join public.organisations o on o.id=m.organisation_id
 where m.organisation_id=oid and m.user_id=(select auth.uid()) and not m.suspended and (m.expires_at is null or m.expires_at>now())
 and (m.role<>'guest' or o.allow_guests) and (not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or m.role='guest')
$$;
create function ib_private.org_role(oid uuid) returns text language sql stable security definer set search_path='' as $$
 select ib_private.org_member_role(oid) from public.organisations o where o.id=oid and not o.archived
$$;
create function ib_private.org_admin(oid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.org_role(oid) in ('owner','admin'),false)
$$;
create function ib_private.org_staff(oid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.org_role(oid) in ('owner','admin','teacher'),false)
$$;
-- Every board-derived policy inherits the tenant gate before evaluating ownership, invitations or public visibility.
create or replace function ib_private.board_role(bid uuid) returns text language sql stable security definer set search_path='' as $$
 select case
 when b.organisation_id is not null and ib_private.org_role(b.organisation_id) is null then null
 when b.owner_id=(select auth.uid()) and (b.organisation_id is null or ib_private.org_staff(b.organisation_id)) then 'owner'
 when b.organisation_id is not null and ib_private.org_admin(b.organisation_id) then 'admin'
 when b.unit_id is not null and not exists(select 1 from public.org_unit_members u where u.unit_id=b.unit_id and u.user_id=(select auth.uid())) and m.role is null then null
 when m.role is not null then case when b.organisation_id is not null and ib_private.org_role(b.organisation_id)='guest' and m.role in ('admin','moderator') then 'reader' else m.role end
 when b.unit_id is not null and exists(select 1 from public.org_unit_members u where u.unit_id=b.unit_id and u.user_id=(select auth.uid())) then 'writer'
 when not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and b.visibility='write' then 'writer'
 when not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and b.visibility='read' then 'reader' end
 from public.boards b left join public.board_members m on m.board_id=b.id and m.user_id=(select auth.uid())
 where b.id=bid and (select auth.uid()) is not null
$$;
alter policy board_read on public.boards using((owner_id=(select auth.uid()) and (organisation_id is null or ib_private.org_staff(organisation_id))) or ib_private.board_role(id) is not null);
alter policy board_create on public.boards with check(owner_id=(select auth.uid()) and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and (organisation_id is null or ib_private.org_staff(organisation_id)));
alter policy board_delete on public.boards using(ib_private.board_role(id)='owner' or (organisation_id is not null and ib_private.org_admin(organisation_id)));
alter policy member_view on public.board_members using(ib_private.board_role(board_id) is not null and (user_id=(select auth.uid()) or ib_private.manager(board_id)));
alter policy member_remove on public.board_members using(ib_private.board_role(board_id) is not null and (ib_private.board_role(board_id)='owner' or user_id=(select auth.uid())));
-- Storage owners also lose access after membership revocation; short-lived preissued URLs expire normally.
alter policy ib_media_read on storage.objects using(bucket_id='ideaboard-media' and exists(select 1 from public.boards b where b.id::text=(storage.foldername(name))[1] and ib_private.board_role(b.id) is not null) and ((storage.foldername(name))[2]=(select auth.uid())::text or exists(select 1 from public.posts p where p.media_path=name and ib_private.read_post(p.id))));
create or replace function ib_private.join_code(input_code text) returns uuid language plpgsql security definer set search_path='' as $$
declare inv public.board_invites%rowtype; b public.boards%rowtype;
begin
 if (select auth.uid()) is null then raise exception 'Sign in first'; end if;
 select * into inv from public.board_invites where code=upper(trim(input_code)) and expires_at>now();
 if not found then raise exception 'Invalid or expired joining code'; end if;
 select * into b from public.boards where id=inv.board_id;
 if b.organisation_id is not null and ib_private.org_role(b.organisation_id) is null then raise exception 'Join the organisation first';end if;
 if b.owner_id=(select auth.uid()) then return inv.board_id; end if;
 if (coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or (b.organisation_id is not null and ib_private.org_role(b.organisation_id)='guest')) and inv.role in ('admin','moderator') then raise exception 'Guest access cannot administer a board'; end if;
 insert into public.board_members(board_id,user_id,role,section_name) values(inv.board_id,(select auth.uid()),inv.role,inv.section_name) on conflict(board_id,user_id) do nothing;
 return inv.board_id;
end $$;
create or replace function ib_private.guard_board() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.id<>old.id or new.organisation_id is distinct from old.organisation_id then raise exception 'Board identity and tenant are immutable';end if;
 if new.owner_id<>old.owner_id and not (old.organisation_id is not null and ib_private.org_admin(old.organisation_id) and exists(select 1 from public.org_members m where m.organisation_id=old.organisation_id and m.user_id=new.owner_id and m.role in ('owner','admin','teacher') and not m.suspended and (m.expires_at is null or m.expires_at>now()))) then raise exception 'Ownership transfer requires an active organisation staff member and administrator';end if;
 return new;
end $$;
-- Prevent org guests from receiving elevated board permissions even through direct member edits.
create function ib_private.guard_org_board_member() returns trigger language plpgsql security definer set search_path='' as $$
declare oid uuid; mrole text;
begin
 select organisation_id into oid from public.boards where id=new.board_id;
 if tg_op='UPDATE' and (new.board_id<>old.board_id or new.user_id<>old.user_id) then raise exception 'Member identity is immutable';end if;
 if oid is not null then
 select role into mrole from public.org_members where organisation_id=oid and user_id=new.user_id and not suspended and (expires_at is null or expires_at>now());
 if mrole is null or (mrole='guest' and new.role in ('admin','moderator')) then raise exception 'Invalid tenant board membership';end if;
 end if;return new;
end $$;
create trigger org_board_member_guard before insert or update on public.board_members for each row execute function ib_private.guard_org_board_member();
create function ib_private.guard_org_member() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.organisation_id<>old.organisation_id or new.user_id<>old.user_id or old.role='owner' or new.role='owner') then raise exception 'Owner and membership identity are immutable';end if;
 if tg_op='DELETE' and old.role='owner' then raise exception 'Owner cannot be removed';end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger org_member_guard before update or delete on public.org_members for each row execute function ib_private.guard_org_member();
create function ib_private.guard_org() returns trigger language plpgsql set search_path='' as $$
begin if new.id<>old.id or new.owner_id<>old.owner_id then raise exception 'Organisation identity is immutable';end if;return new;end $$;
create trigger org_guard before update on public.organisations for each row execute function ib_private.guard_org();

create function ib_private.create_org(org_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare oid uuid;
begin
 if (select auth.uid()) is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Registered account required';end if;
 insert into public.organisations(name,owner_id) values(trim(org_name),(select auth.uid())) returning id into oid;
 insert into public.org_members(organisation_id,user_id,role,display_name) values(oid,(select auth.uid()),'owner','Owner');
 return oid;
end $$;
create function public.create_organisation(org_name text) returns uuid language sql security invoker set search_path='' as $$select ib_private.create_org(org_name)$$;
create function ib_private.join_org(input_code text,member_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare inv public.org_invites%rowtype; o public.organisations%rowtype;
begin
 if (select auth.uid()) is null then raise exception 'Sign in first';end if;
 select * into inv from public.org_invites where code=lower(trim(input_code)) and expires_at>now();
 if not found then raise exception 'Invalid or expired invitation';end if;
 select * into o from public.organisations where id=inv.organisation_id and not archived;
 if not found or (inv.role='guest' and not o.allow_guests) or (coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and inv.role<>'guest') then raise exception 'Invitation not available';end if;
 insert into public.org_members(organisation_id,user_id,role,display_name) values(o.id,(select auth.uid()),inv.role,left(trim(member_name),150)) on conflict(organisation_id,user_id) do nothing;
 if ib_private.org_role(o.id) is null then raise exception 'Membership inactive';end if;
 return o.id;
end $$;
create function public.join_organisation(input_code text,member_name text) returns uuid language sql security invoker set search_path='' as $$select ib_private.join_org(input_code,member_name)$$;
revoke execute on function public.create_organisation(text),public.join_organisation(text,text) from public,anon;
grant execute on function public.create_organisation(text),public.join_organisation(text,text) to authenticated;
revoke execute on function ib_private.org_member_role(uuid),ib_private.org_role(uuid),ib_private.org_admin(uuid),ib_private.org_staff(uuid),ib_private.create_org(text),ib_private.join_org(text,text) from public,anon;
grant execute on function ib_private.org_member_role(uuid),ib_private.org_role(uuid),ib_private.org_admin(uuid),ib_private.org_staff(uuid),ib_private.create_org(text),ib_private.join_org(text,text) to authenticated;
revoke execute on function ib_private.guard_org_board_member(),ib_private.guard_org_member(),ib_private.guard_org() from public,anon,authenticated;

-- Explicit privileges and policies: no unauthenticated access.
do $$declare t text;begin
 foreach t in array array['organisations','org_members','org_invites','org_units','org_unit_members','org_folders','org_resources','org_roster','org_audit','org_board_versions'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 end loop;
end$$;
grant update on public.organisations to authenticated;
grant update,delete on public.org_members to authenticated;
grant insert,delete on public.org_invites to authenticated;
grant insert,update,delete on public.org_units,public.org_unit_members,public.org_folders,public.org_resources,public.org_roster to authenticated;
create policy org_read on public.organisations for select to authenticated using(ib_private.org_member_role(id) is not null);
create policy org_update on public.organisations for update to authenticated using(ib_private.org_member_role(id) in ('owner','admin')) with check(ib_private.org_member_role(id) in ('owner','admin'));
create policy org_member_read on public.org_members for select to authenticated using(ib_private.org_role(organisation_id) is not null and (user_id=(select auth.uid()) or ib_private.org_staff(organisation_id)));
create policy org_member_update on public.org_members for update to authenticated using(ib_private.org_admin(organisation_id) and role<>'owner') with check(ib_private.org_admin(organisation_id) and role<>'owner');
create policy org_member_delete on public.org_members for delete to authenticated using(ib_private.org_admin(organisation_id) and role<>'owner');
create policy org_invite_read on public.org_invites for select to authenticated using(ib_private.org_admin(organisation_id));
create policy org_invite_add on public.org_invites for insert to authenticated with check(ib_private.org_admin(organisation_id) and expires_at>now() and expires_at<=now()+interval '30 days');
create policy org_invite_delete on public.org_invites for delete to authenticated using(ib_private.org_admin(organisation_id));
create policy org_unit_read on public.org_units for select to authenticated using(ib_private.org_role(organisation_id) is not null);
create policy org_unit_write on public.org_units for all to authenticated using(ib_private.org_staff(organisation_id)) with check(ib_private.org_staff(organisation_id));
create policy org_enrol_read on public.org_unit_members for select to authenticated using(ib_private.org_role(organisation_id) is not null and (user_id=(select auth.uid()) or ib_private.org_staff(organisation_id)));
create policy org_enrol_write on public.org_unit_members for all to authenticated using(ib_private.org_staff(organisation_id)) with check(ib_private.org_staff(organisation_id));
create policy org_folder_read on public.org_folders for select to authenticated using(ib_private.org_role(organisation_id) is not null);
create policy org_folder_write on public.org_folders for all to authenticated using(ib_private.org_staff(organisation_id)) with check(ib_private.org_staff(organisation_id));
create policy org_resource_read on public.org_resources for select to authenticated using(ib_private.org_role(organisation_id) is not null);
create policy org_resource_insert on public.org_resources for insert to authenticated with check(ib_private.org_staff(organisation_id) and author_id=(select auth.uid()));
create policy org_resource_update on public.org_resources for update to authenticated using(ib_private.org_staff(organisation_id)) with check(ib_private.org_staff(organisation_id));
create policy org_resource_delete on public.org_resources for delete to authenticated using(ib_private.org_staff(organisation_id));
create policy org_roster_access on public.org_roster for all to authenticated using(ib_private.org_staff(organisation_id)) with check(ib_private.org_staff(organisation_id));
create policy org_audit_read on public.org_audit for select to authenticated using(ib_private.org_admin(organisation_id));
create policy org_version_read on public.org_board_versions for select to authenticated using(ib_private.org_admin(organisation_id));
-- Prevent tenant reassignment even by a user who belongs to two organisations.
create function ib_private.guard_tenant_row() returns trigger language plpgsql set search_path='' as $$
begin if new.organisation_id<>old.organisation_id then raise exception 'Tenant is immutable';end if;return new;end $$;
revoke execute on function ib_private.guard_tenant_row() from public,anon,authenticated;
do $$declare t text;begin foreach t in array array['org_units','org_unit_members','org_folders','org_resources','org_roster'] loop
 execute format('create trigger tenant_guard before update on public.%I for each row execute function ib_private.guard_tenant_row()',t);
end loop;end$$;
create function ib_private.audit_org() returns trigger language plpgsql security definer set search_path='' as $$
declare rowdata jsonb; oid uuid;
begin
 if tg_op='DELETE' then rowdata=to_jsonb(old);else rowdata=to_jsonb(new);end if;
 oid=case when tg_table_name='organisations' then (rowdata->>'id')::uuid else (rowdata->>'organisation_id')::uuid end;
 if oid is not null and exists(select 1 from public.organisations where id=oid) then
 insert into public.org_audit(organisation_id,actor_id,action,entity_id) values(oid,(select auth.uid()),tg_table_name||'.'||lower(tg_op),coalesce(rowdata->>'id',rowdata->>'user_id'));
 if tg_table_name='boards' and tg_op='UPDATE' then
 insert into public.org_board_versions(organisation_id,board_id,actor_id,snapshot) values(oid,old.id,(select auth.uid()),to_jsonb(old)-'owner_id'-'organisation_id'-'id'-'created_at');end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
revoke execute on function ib_private.audit_org() from public,anon,authenticated;
do $$declare t text;begin foreach t in array array['organisations','org_members','org_invites','org_units','org_unit_members','org_folders','org_resources','org_roster','boards'] loop
 execute format('create trigger org_audit_trigger after insert or update or delete on public.%I for each row execute function ib_private.audit_org()',t);
end loop;end$$;
