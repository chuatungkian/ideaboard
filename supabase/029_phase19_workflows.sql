-- Additive event automation on existing posts. Board administrators configure
-- rules in boards.presentation. The caller's RLS and existing guards remain
-- authoritative. No SECURITY DEFINER, new public RPC, data rewrite or key.
create function ib_private.phase19_apply_workflow() returns trigger
language plpgsql security invoker set search_path='' as $$
declare b public.boards%rowtype; r jsonb; configured jsonb; t jsonb; tags jsonb;
 event_kind text; cond text; match_value text; act text; val text; due_date date;
begin
 if auth.uid() is null or new.status is distinct from 'approved' or new.archived then return new; end if;
 if tg_op='UPDATE' and old.board_id is distinct from new.board_id then return new; end if;
 select * into b from public.boards where id=new.board_id;
 if not found or b.frozen or not ib_private.writable(new.board_id,new.section) then return new; end if;
 configured:=b.presentation->'ideas19_rules';
 if jsonb_typeof(configured) is distinct from 'array' then return new; end if;
 for r in select value from jsonb_array_elements(configured) with ordinality as x(value,n) where n<=20 loop
  if jsonb_typeof(r) is distinct from 'object' or r->'enabled' is distinct from 'true'::jsonb then continue; end if;
  if new.archived then exit; end if;
  event_kind:=r->>'trigger';cond:=r->>'condition';match_value:=left(coalesce(r->>'match',''),200);
  if event_kind='created' then if tg_op<>'INSERT' then continue; end if;
  elsif event_kind='approved' then if tg_op<>'UPDATE' then continue; end if; if old.status='approved' then continue; end if;
  elsif event_kind='updated' then if tg_op<>'UPDATE' then continue; end if; if (old.title,old.body,old.section) is not distinct from (new.title,new.body,new.section) then continue; end if;
  else continue; end if;
  tags:=new.presentation->'tags'; if jsonb_typeof(tags) is distinct from 'array' then tags:='[]'; end if;
  if cond='contains' then if match_value='' or strpos(lower(coalesce(new.title,'')||' '||coalesce(new.body,'')),lower(match_value))=0 then continue;end if;
  elsif cond='section' then if new.section is distinct from match_value then continue;end if;
  elsif cond='tag' then if not tags ? match_value then continue;end if;
  elsif cond is distinct from 'any' then continue; end if;
  act:=r->>'action';val:=left(coalesce(r->>'value',''),200);
  t:=new.presentation->'ideas19_task';if jsonb_typeof(t) is distinct from 'object' then t:='{}';end if;
  if act='tag' and val<>'' then
   val:=left(val,45);
   if not tags ? val and jsonb_array_length(tags)<10 then new.presentation:=jsonb_set(new.presentation,'{tags}',tags||jsonb_build_array(val),true);end if;
  elsif act='section' and (val='' or b.sections ? val) and ib_private.writable(new.board_id,val) then new.section:=val;
  elsif act='archive' and ib_private.manager(new.board_id) then new.archived:=true;
  elsif act='assignee' and val<>'' then new.presentation:=jsonb_set(new.presentation,'{ideas19_task}',t||jsonb_build_object('assignee',val),true);
  elsif act='priority' and val in ('low','medium','high','urgent') then new.presentation:=jsonb_set(new.presentation,'{ideas19_task}',t||jsonb_build_object('priority',val),true);
  elsif act='deadline' and val ~ '^[0-9]{1,3}$' then
   if val::int<=365 and coalesce(t->>'due','')='' then
    due_date:=(now() at time zone 'UTC')::date+val::int;
    if coalesce(t->>'start','')='' or t->>'start'<=due_date::text then new.presentation:=jsonb_set(new.presentation,'{ideas19_task}',t||jsonb_build_object('due',due_date::text),true);end if;
   end if;
  end if;
 end loop;
 return new;
end$$;
revoke execute on function ib_private.phase19_apply_workflow() from public,anon,authenticated;
-- Sort after existing BEFORE validation/moderation triggers. Changes are still
-- checked by the final RLS WITH CHECK; destination section is explicitly checked.
create trigger zz19_apply_workflow before insert or update on public.posts
for each row execute function ib_private.phase19_apply_workflow();
