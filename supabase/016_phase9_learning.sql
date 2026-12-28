-- Phase 9A: scoped learning activities and immutable private submissions.
create table public.learning_tasks (
 id uuid primary key default gen_random_uuid(),
 board_id uuid not null references public.boards(id) on delete cascade,
 section text not null default '' check(length(section)<=300),
 title text not null check(length(trim(title)) between 1 and 200),
 kind text not null check(kind in ('assessment','quiz','exit','reflection','journal','self','peer')),
 prompt text not null default '' check(length(prompt)<=12000),
 options jsonb not null default '[]' check(jsonb_typeof(options)='array' and jsonb_array_length(options)<=30 and octet_length(options::text)<=10000),
 rubric jsonb not null default '[]' check(jsonb_typeof(rubric)='array' and jsonb_array_length(rubric)<=20 and octet_length(rubric::text)<=10000),
 deadline timestamptz,
 closed boolean not null default false,
 created_at timestamptz not null default now(),
 unique(id,board_id)
);
create table public.learning_entries (
 id uuid primary key default gen_random_uuid(),
 task_id uuid not null,
 board_id uuid not null,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 1 and 100),
 body text not null default '' check(length(body)<=20000),
 answers jsonb not null default '{}' check(jsonb_typeof(answers)='object' and octet_length(answers::text)<=12000),
 target_post_id uuid references public.posts(id) on delete set null,
 created_at timestamptz not null default now(),
 unique(id,board_id),
 foreign key(task_id,board_id) references public.learning_tasks(id,board_id) on delete cascade
);
create table public.learning_feedback (
 id uuid primary key default gen_random_uuid(),
 entry_id uuid not null,
 board_id uuid not null,
 teacher_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 body text not null default '' check(length(body)<=12000),
 scores jsonb not null default '{}' check(jsonb_typeof(scores)='object' and octet_length(scores::text)<=10000),
 created_at timestamptz not null default now(),
 foreign key(entry_id,board_id) references public.learning_entries(id,board_id) on delete cascade
);
create index learning_tasks_board on public.learning_tasks(board_id,section,created_at);
create index learning_entries_task on public.learning_entries(task_id,user_id,created_at);
create index learning_entries_board on public.learning_entries(board_id);
create index learning_feedback_entry on public.learning_feedback(entry_id,created_at);
create index learning_feedback_board on public.learning_feedback(board_id);
alter table public.learning_tasks enable row level security;
alter table public.learning_entries enable row level security;
alter table public.learning_feedback enable row level security;
revoke all on public.learning_tasks,public.learning_entries,public.learning_feedback from public,anon,authenticated;
grant select,insert,update,delete on public.learning_tasks to authenticated;
grant select,insert on public.learning_entries,public.learning_feedback to authenticated;
create policy learning_task_read on public.learning_tasks for select to authenticated using(ib_private.section_ok(board_id,section));
create policy learning_task_create on public.learning_tasks for insert to authenticated with check(ib_private.manager(board_id) and ib_private.section_ok(board_id,section));
create policy learning_task_edit on public.learning_tasks for update to authenticated using(ib_private.manager(board_id) and ib_private.section_ok(board_id,section)) with check(ib_private.manager(board_id) and ib_private.section_ok(board_id,section));
create policy learning_task_delete on public.learning_tasks for delete to authenticated using(ib_private.manager(board_id) and ib_private.section_ok(board_id,section));
create policy learning_entry_read on public.learning_entries for select to authenticated using(
 (user_id=(select auth.uid()) or ib_private.manager(board_id)) and exists(select 1 from public.learning_tasks t where t.id=task_id and t.board_id=learning_entries.board_id)
);
create policy learning_entry_add on public.learning_entries for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(select 1 from public.learning_tasks t where t.id=task_id and t.board_id=learning_entries.board_id and not t.closed and (t.deadline is null or t.deadline>now()) and ib_private.writable(t.board_id,t.section)
 and ((t.kind<>'peer' and target_post_id is null) or (t.kind='peer' and exists(select 1 from public.posts p where p.id=target_post_id and p.board_id=t.board_id and p.user_id<>(select auth.uid()) and ib_private.read_post(p.id) and (t.section='' or t.section=p.section)))))
);
create policy learning_feedback_read on public.learning_feedback for select to authenticated using(exists(select 1 from public.learning_entries e where e.id=entry_id and e.board_id=learning_feedback.board_id));
create policy learning_feedback_add on public.learning_feedback for insert to authenticated with check(teacher_id=(select auth.uid()) and ib_private.manager(board_id) and exists(select 1 from public.learning_entries e where e.id=entry_id and e.board_id=learning_feedback.board_id));
-- Disallow moving tasks with existing submissions or changing their assessment criteria.
create function ib_private.guard_learning_task() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.id<>old.id or new.board_id<>old.board_id or new.created_at<>old.created_at then raise exception 'Learning task identity is immutable'; end if;
 if (new.section<>old.section or new.kind<>old.kind or new.prompt<>old.prompt or new.options<>old.options or new.rubric<>old.rubric) and exists(select 1 from public.learning_entries e where e.task_id=old.id) then raise exception 'Duplicate the task to change its assessment content after submissions';end if;
 return new;
end$$;
revoke execute on function ib_private.guard_learning_task() from public,anon,authenticated;
create trigger learning_task_guard before update on public.learning_tasks for each row execute function ib_private.guard_learning_task();
