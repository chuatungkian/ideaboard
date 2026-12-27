-- Run once in a new Supabase project's SQL Editor. Never expose service_role.
create table public.boards (
 id uuid primary key, owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(), title text not null check(length(title)<=300), description text not null default '', layout text not null check(layout in ('Wall','Columns','Grid','Table','Freeform','Rows','Timeline','Stream','Map')), color text not null check(color ~ '^#[0-9a-fA-F]{6}$'), sections jsonb not null default '["Ideas"]', comments boolean not null default true, reactions boolean not null default true, moderation boolean not null default false, frozen boolean not null default false, visibility text not null default 'private' check(visibility in ('private','read','write')), favorite boolean not null default false, archived boolean not null default false, created_at timestamptz not null default now()
);
create table public.posts (
 id uuid primary key, board_id uuid not null references public.boards(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(), section text not null, title text not null default '', body text not null default '', color text not null check(color ~ '^#[0-9a-fA-F]{6}$'), url text not null default '', author text not null default 'Anonymous', status text not null default 'approved' check(status in ('pending','approved')), pinned boolean not null default false, created_at timestamptz not null default now(), x numeric not null default 20, y numeric not null default 20, location text not null default '', lat numeric, lng numeric
);
create table public.comments (id uuid primary key, post_id uuid not null references public.posts(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(), author text not null, body text not null, created_at timestamptz not null default now());
create table public.reactions (id uuid primary key, post_id uuid not null references public.posts(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(), unique(post_id,user_id));
create index posts_board on public.posts(board_id);
create index comments_post on public.comments(post_id);
create index reactions_post on public.reactions(post_id);
alter table public.boards enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
-- Public here means accessible to signed-in users; no anonymous read policy.
create policy board_read on public.boards for select to authenticated using(owner_id=auth.uid() or visibility in ('read','write'));
create policy board_create on public.boards for insert to authenticated with check(owner_id=auth.uid());
create policy board_update on public.boards for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy board_delete on public.boards for delete to authenticated using(owner_id=auth.uid());
create policy post_read on public.posts for select to authenticated using(exists(select 1 from public.boards b where b.id=board_id and (b.owner_id=auth.uid() or (b.visibility in ('read','write') and (status='approved' or user_id=auth.uid())))));
create policy post_create on public.posts for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.boards b where b.id=board_id and not b.frozen and (b.owner_id=auth.uid() or (b.visibility='write' and not pinned and (not b.moderation or status='pending')))));
create policy post_update on public.posts for update to authenticated using(exists(select 1 from public.boards b where b.id=board_id and not b.frozen and (b.owner_id=auth.uid() or (b.visibility='write' and user_id=auth.uid())))) with check(exists(select 1 from public.boards b where b.id=board_id and not b.frozen and (b.owner_id=auth.uid() or (b.visibility='write' and user_id=auth.uid() and not pinned and (not b.moderation or status='pending')))));
create policy post_delete on public.posts for delete to authenticated using(exists(select 1 from public.boards b where b.id=board_id and not b.frozen and (b.owner_id=auth.uid() or (b.visibility='write' and user_id=auth.uid()))));
-- Prevent contributors from switching ownership/board or bypassing approval after editing.
create function public.guard_post_update() returns trigger language plpgsql set search_path=public as $$
begin
 if new.board_id <> old.board_id or new.user_id <> old.user_id then raise exception 'Post ownership and board are immutable'; end if;
 if not exists(select 1 from public.boards where id=old.board_id and owner_id=auth.uid()) then
   if new.status <> old.status or new.pinned <> old.pinned then raise exception 'Only board owners may moderate or pin'; end if;
   if exists(select 1 from public.boards where id=old.board_id and moderation) then new.status='pending'; end if;
 end if;
 return new;
end $$;
create trigger guard_post before update on public.posts for each row execute function public.guard_post_update();
create policy comment_read on public.comments for select to authenticated using(exists(select 1 from public.posts p where p.id=post_id));
create policy comment_add on public.comments for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.posts p join public.boards b on b.id=p.board_id where p.id=post_id and p.status='approved' and b.comments and not b.frozen and (b.owner_id=auth.uid() or b.visibility='write')));
create policy comment_remove on public.comments for delete to authenticated using(exists(select 1 from public.posts p join public.boards b on b.id=p.board_id where p.id=post_id and not b.frozen and (b.owner_id=auth.uid() or user_id=auth.uid())));
create policy reaction_read on public.reactions for select to authenticated using(exists(select 1 from public.posts p where p.id=post_id));
create policy reaction_add on public.reactions for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.posts p join public.boards b on b.id=p.board_id where p.id=post_id and p.status='approved' and b.reactions and not b.frozen and (b.owner_id=auth.uid() or b.visibility='write')));
create policy reaction_remove on public.reactions for delete to authenticated using(user_id=auth.uid() and exists(select 1 from public.posts p join public.boards b on b.id=p.board_id where p.id=post_id and not b.frozen));
-- Restrict access to signed-in users even if default schema grants differ.
revoke all on public.boards,public.posts,public.comments,public.reactions from anon;
grant select,insert,update,delete on public.boards,public.posts,public.comments,public.reactions to authenticated;
