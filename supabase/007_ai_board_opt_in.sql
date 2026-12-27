-- Phase 5: board administrator opt-in to IdeaBoard's browser-only AI interface.
-- No API keys, prompts, model outputs, usage data or external requests stored by Supabase.
-- Existing board_update RLS restricts changes to owners and admins.
alter table public.boards add column if not exists ai_enabled boolean not null default false;
comment on column public.boards.ai_enabled is 'Board administrators may explicitly opt in to the browser-only AI tools. Not a provider-side spending or data-egress enforcement mechanism.';
