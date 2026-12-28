-- Cover user foreign keys for efficient account cleanup and scoped presence maintenance.
create index shared_doc_events_user_idx on public.shared_doc_events(user_id);
create index shared_doc_presence_user_idx on public.shared_doc_presence(user_id);
create index visual_pointer_presence_user_idx on public.visual_pointer_presence(user_id);
