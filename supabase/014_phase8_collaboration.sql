-- Phase 8: scoped ephemeral presence, private interaction rows, classroom gates and edit conflicts.
alter table public.posts add column updated_at timestamptz not null default now();
create function ib_private.touch_post() returns trigger language plpgsql set search_path='' as $$begin new.updated_at=clock_timestamp();return new;end$$;
revoke execute on function ib_private.touch_post() from public,anon,authenticated;
create trigger phase8_touch_post before update on public.posts for each row execute function ib_private.touch_post();
alter table public.comments add column parent_id uuid references public.comments(id) on delete set null;
create function ib_private.guard_comment_parent() returns trigger language plpgsql set search_path='' as $$
begin if new.parent_id is not null and not exists(select 1 from public.comments c where c.id=new.parent_id and c.post_id=new.post_id and c.parent_id is null) then raise exception 'Reply must reference a comment on this post';end if;return new;end$$;
revoke execute on function ib_private.guard_comment_parent() from public,anon,authenticated;
create trigger phase8_comment_parent before insert or update on public.comments for each row execute function ib_private.guard_comment_parent();
create or replace function ib_private.writable(bid uuid,sec text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.board_role(bid) in ('owner','admin','moderator','writer') and ib_private.section_ok(bid,sec)
 and not b.frozen and (b.deadline is null or b.deadline>now() or ib_private.manager(bid))
 and (ib_private.manager(bid) or coalesce(b.presentation->'classroom'->>'status','idle') not in ('paused','ended')),false)
 from public.boards b where b.id=bid
$$;
create or replace function ib_private.read_post_row(bid uuid,sec text,author uuid,state text,scheduled timestamptz) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ib_private.section_ok(bid,sec) and
 (ib_private.manager(bid) or author=(select auth.uid()) or
 (state='approved' and (scheduled is null or scheduled<=now()) and not b.submissions_only
 and coalesce(b.presentation->'classroom'->>'reveal','true')<>'false'
 and (not b.blind or exists(select 1 from public.posts mine where mine.board_id=b.id and mine.user_id=(select auth.uid()) and (mine.publish_at is null or mine.publish_at<=now()))))),false)
 from public.boards b where b.id=bid
$$;
create table public.board_presence(
 board_id uuid references public.boards(id) on delete cascade not null,
 user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
 section text not null default '' check(length(section)<=300),
 alias text not null check(length(alias) between 1 and 80),
 payload jsonb not null default '{}' check(jsonb_typeof(payload)='object' and octet_length(payload::text)<4000),
 seen_at timestamptz not null default now(),
 primary key(board_id,user_id)
);
alter table public.board_presence enable row level security;
revoke all on public.board_presence from public,anon,authenticated;
grant select,insert,update,delete on public.board_presence to authenticated;
create policy presence_read on public.board_presence for select to authenticated using(seen_at>now()-interval '20 seconds' and ib_private.section_ok(board_id,section));
create policy presence_add on public.board_presence for insert to authenticated with check(user_id=auth.uid() and ib_private.section_ok(board_id,section));
create policy presence_change on public.board_presence for update to authenticated using(user_id=auth.uid() and ib_private.board_role(board_id) is not null) with check(user_id=auth.uid() and ib_private.section_ok(board_id,section));
-- Owners must be able to update an expired heartbeat without exposing it to other participants.
create policy presence_own on public.board_presence for select to authenticated using(user_id=auth.uid() and ib_private.board_role(board_id) is not null);
create policy presence_remove on public.board_presence for delete to authenticated using(user_id=auth.uid());
create function ib_private.guard_presence() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.board_id<>old.board_id or new.user_id<>old.user_id) then raise exception 'Presence identity immutable';end if;
 new.seen_at=clock_timestamp();
 if not ib_private.manager(new.board_id) then new.payload=new.payload-'presenter';end if;
 -- Never broadcast the identity of hidden/pending posts or arbitrary typed text.
 new.payload=new.payload-'editing';
 if new.payload ? 'presenter' and exists(select 1 from public.boards b where b.id=new.board_id and (b.blind or b.submissions_only or b.presentation->'classroom'->>'reveal'='false')) then new.payload=new.payload-'presenter';end if;
 return new;
end$$;
revoke execute on function ib_private.guard_presence() from public,anon,authenticated;
create trigger phase8_presence_guard before insert or update on public.board_presence for each row execute function ib_private.guard_presence();
create function public.phase8_pulse(bid uuid,sec text,label text,details jsonb) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 insert into public.board_presence(board_id,user_id,section,alias,payload) values(bid,auth.uid(),sec,label,details)
 on conflict(board_id,user_id) do update set section=excluded.section,alias=excluded.alias,payload=excluded.payload;
 return true;
end$$;
revoke execute on function public.phase8_pulse(uuid,text,text,jsonb) from public,anon;
grant execute on function public.phase8_pulse(uuid,text,text,jsonb) to authenticated;
create table public.post_interactions(
 id uuid primary key default gen_random_uuid(),post_id uuid not null references public.posts(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('emoji','rank','rating','bookmark','follow','poll')),
 value jsonb not null check(octet_length(value::text)<=2000),unique(post_id,user_id,kind)
);
alter table public.post_interactions enable row level security;
revoke all on public.post_interactions from public,anon,authenticated;
grant select,insert,update,delete on public.post_interactions to authenticated;
create function ib_private.interaction_ok(pid uuid,k text,v jsonb) returns boolean language plpgsql stable security definer set search_path='' as $$
declare p public.posts%rowtype; n int; item jsonb;
begin
 if auth.uid() is null or not coalesce(ib_private.read_post(pid),false) then return false;end if;
 if k in ('bookmark','follow') then return v in ('true'::jsonb,'false'::jsonb);end if;
 if not coalesce(ib_private.engage(pid,case when k='poll' then 'poll' else 'reaction' end),false) then return false;end if;
 if k='emoji' then return v in ('"👍"'::jsonb,'"❤️"'::jsonb,'"💡"'::jsonb,'"🎉"'::jsonb,'"🤔"'::jsonb,'null'::jsonb);end if;
 if k='rank' then return v in ('-1'::jsonb,'0'::jsonb,'1'::jsonb);end if;
 if k='rating' then return v in ('0'::jsonb,'1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb,'5'::jsonb);end if;
 if k='poll' then
  select * into p from public.posts where id=pid;
  if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>10 then return false;end if;
  if p.presentation->>'poll_mode' is distinct from 'multiple' and jsonb_array_length(v)>1 then return false;end if;
  for item in select value from jsonb_array_elements(v) loop
   if jsonb_typeof(item)<>'number' or item::text !~ '^[0-9]+$' then return false;end if;
   n:=item::text::int;if n<0 or n>=jsonb_array_length(p.poll) then return false;end if;
  end loop;
  return jsonb_array_length(v)=(select count(distinct value) from jsonb_array_elements(v));
 end if;
 return false;
end$$;
revoke execute on function ib_private.interaction_ok(uuid,text,jsonb) from public,anon;
grant execute on function ib_private.interaction_ok(uuid,text,jsonb) to authenticated;
create policy interactions_own on public.post_interactions for select to authenticated using(user_id=auth.uid() and ib_private.read_post(post_id));
create policy interactions_add on public.post_interactions for insert to authenticated with check(user_id=auth.uid() and ib_private.interaction_ok(post_id,kind,value));
create policy interactions_update on public.post_interactions for update to authenticated using(user_id=auth.uid() and ib_private.read_post(post_id)) with check(user_id=auth.uid() and ib_private.interaction_ok(post_id,kind,value));
create policy interactions_delete on public.post_interactions for delete to authenticated using(user_id=auth.uid());
create function ib_private.guard_interaction() returns trigger language plpgsql set search_path='' as $$
begin if new.id<>old.id or new.user_id<>old.user_id or new.post_id<>old.post_id or new.kind<>old.kind then raise exception 'Interaction identity immutable';end if;return new;end$$;
revoke execute on function ib_private.guard_interaction() from public,anon,authenticated;
create trigger phase8_interaction_guard before update on public.post_interactions for each row execute function ib_private.guard_interaction();
create function public.phase8_interact(pid uuid,k text,v jsonb) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 insert into public.post_interactions(post_id,user_id,kind,value) values(pid,auth.uid(),k,v)
 on conflict(post_id,user_id,kind) do update set value=excluded.value;
 return true;
end$$;
revoke execute on function public.phase8_interact(uuid,text,jsonb) from public,anon;
grant execute on function public.phase8_interact(uuid,text,jsonb) to authenticated;
-- Aggregate anonymously: private function only returns counts for accessible posts.
create function ib_private.phase8_totals(bid uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('post_id',x.post_id,'kind',x.kind,'value',x.value,'count',x.n)),'[]'::jsonb) from (
 select i.post_id,i.kind,i.value,count(*) n from public.post_interactions i join public.posts p on p.id=i.post_id
 where p.board_id=bid and ib_private.read_post(p.id) and i.kind in ('emoji','rank','rating','poll')
 group by i.post_id,i.kind,i.value) x
 where auth.uid() is not null
$$;
revoke execute on function ib_private.phase8_totals(uuid) from public,anon;
grant execute on function ib_private.phase8_totals(uuid) to authenticated;
create function public.phase8_totals(bid uuid) returns jsonb language sql stable security invoker set search_path='' as $$select ib_private.phase8_totals(bid)$$;
revoke execute on function public.phase8_totals(uuid) from public,anon;
grant execute on function public.phase8_totals(uuid) to authenticated;
-- Randomise existing writer/reader assignments, never create memberships or elevate roles.
create function public.phase8_groups(bid uuid) returns integer language plpgsql security invoker set search_path='' as $$
declare names jsonb; n int; i int:=0; m record;
begin
 if ib_private.board_role(bid) is distinct from 'owner' then raise exception 'Board owner required' using errcode='42501';end if;
 select sections into names from public.boards where id=bid;
 n:=jsonb_array_length(names);if n<2 then raise exception 'Create at least two sections first';end if;
 for m in select user_id from public.board_members where board_id=bid and role in ('writer','reader') order by random() loop
 update public.board_members set section_name=names->>(i%n) where board_id=bid and user_id=m.user_id;i:=i+1;
 end loop;return i;
end$$;
revoke execute on function public.phase8_groups(uuid) from public,anon;
grant execute on function public.phase8_groups(uuid) to authenticated;
create function ib_private.guard_phase8_poll() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (new.poll is distinct from old.poll or new.presentation->>'poll_mode' is distinct from old.presentation->>'poll_mode')
 and exists(select 1 from public.post_interactions where post_id=old.id and kind='poll' and value<>'[]'::jsonb) then raise exception 'Poll options cannot change after voting begins';end if;
 return new;
end$$;
revoke execute on function ib_private.guard_phase8_poll() from public,anon,authenticated;
create trigger phase8_poll_guard before update on public.posts for each row execute function ib_private.guard_phase8_poll();
