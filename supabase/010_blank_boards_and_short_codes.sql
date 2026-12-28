-- Fresh boards, unsectioned canvas objects and non-destructive section removal.
alter table public.boards alter column sections set default '[]'::jsonb;
alter table public.visual_objects drop constraint visual_objects_section_check;
alter table public.visual_objects add constraint visual_objects_section_check check(length(section)<=300);
create or replace function ib_private.visual_writable(bid uuid,sec text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.writable(bid,sec) and exists(
 select 1 from public.boards b where b.id=bid and (sec='' or b.sections ? sec) and
 (ib_private.manager(bid) or not b.moderation)),false)
$$;
-- Lock the board for membership scope changes and new content referencing a named section.
-- Existing legacy orphaned posts remain editable without changing their section.
create function ib_private.guard_section_reference() returns trigger language plpgsql security definer set search_path='' as $$
declare sec text; names jsonb;
begin
 if tg_table_name in ('board_members','board_invites') then
  sec:=new.section_name;
  if tg_op='UPDATE' and sec is not distinct from old.section_name then return new; end if;
 else
  sec:=new.section;
  if tg_op='UPDATE' and sec is not distinct from old.section then return new; end if;
 end if;
 if sec is null or sec='' then return new; end if;
 if tg_table_name in ('posts','visual_objects') and auth.uid() is not null and ib_private.board_role(new.board_id) is null then return new; end if;
 select b.sections into names from public.boards b where b.id=new.board_id for share;
 if not coalesce(names ? sec,false) then raise exception 'Section does not exist'; end if;
 return new;
end $$;
revoke execute on function ib_private.guard_section_reference() from public,anon,authenticated;
create trigger post_section_reference before insert or update on public.posts for each row execute function ib_private.guard_section_reference();
create trigger visual_section_reference before insert or update on public.visual_objects for each row execute function ib_private.guard_section_reference();
create trigger member_section_reference before insert or update on public.board_members for each row execute function ib_private.guard_section_reference();
create trigger invite_section_reference before insert or update on public.board_invites for each row execute function ib_private.guard_section_reference();
create function ib_private.remove_board_section(bid uuid,section_name text) returns boolean language plpgsql security definer set search_path='' as $$
declare b public.boards%rowtype;
begin
 if auth.uid() is null or not coalesce(ib_private.board_role(bid) in ('owner','admin'),false) then raise exception 'Board administrator access required' using errcode='42501'; end if;
 select * into b from public.boards where id=bid for update;
 if not found or b.frozen or section_name is null or section_name='' or not (b.sections ? section_name) then raise exception 'Section unavailable or board frozen';end if;
 if exists(select 1 from public.board_members m where m.board_id=bid and m.section_name=remove_board_section.section_name)
 or exists(select 1 from public.board_invites i where i.board_id=bid and i.section_name=remove_board_section.section_name and i.expires_at>now()) then
   raise exception 'Reassign scoped members and revoke active joining codes before removing this section';
 end if;
 update public.posts p set section='' where p.board_id=bid and p.section=section_name;
 update public.visual_objects o set section='' where o.board_id=bid and o.section=section_name and o.kind<>'connector';
 update public.visual_objects o set section='' where o.board_id=bid and o.section=section_name and o.kind='connector';
 update public.boards set sections=b.sections-section_name where id=bid;
 return true;
end $$;
revoke execute on function ib_private.remove_board_section(uuid,text) from public,anon;
grant execute on function ib_private.remove_board_section(uuid,text) to authenticated;
create function public.remove_board_section(bid uuid,section_name text) returns boolean language sql security invoker set search_path='' as $$
 select ib_private.remove_board_section(bid,section_name)
$$;
revoke execute on function public.remove_board_section(uuid,text) from public,anon;
grant execute on function public.remove_board_section(uuid,text) to authenticated;
-- Eight unambiguous uppercase alphanumeric characters (40 random bits).
-- Keep 32-character legacy codes valid; unique constraint rejects rare collisions.
create function ib_private.short_board_code() returns text language plpgsql volatile security invoker set search_path='' as $$
declare bits bit(40):=('x'||substr(replace(gen_random_uuid()::text,'-',''),1,10))::bit(40);
 alphabet constant text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; result text:=''; i integer;
begin
 for i in 0..7 loop result:=result||substr(alphabet,1+substring(bits from i*5+1 for 5)::integer,1); end loop;
 return result;
end $$;
revoke execute on function ib_private.short_board_code() from public,anon;
grant execute on function ib_private.short_board_code() to authenticated;
alter table public.board_invites alter column code set default ib_private.short_board_code();
alter policy invite_create on public.board_invites with check((ib_private.board_role(board_id)='owner' or ib_private.org_board_admin(board_id)) and code ~ '^([A-Z0-9]{8}|[A-F0-9]{32})$' and expires_at<=now()+interval '30 days');
