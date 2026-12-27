-- Limit vote updates to the choice column; ensure the voter cannot change identity or post.
grant update(choice) on public.poll_votes to authenticated;
create policy vote_update on public.poll_votes for update to authenticated
 using(user_id=(select auth.uid()) and ib_private.engage(post_id,'poll'))
 with check(user_id=(select auth.uid()) and ib_private.engage(post_id,'poll') and exists(select 1 from public.posts p where p.id=post_id and choice<jsonb_array_length(p.poll)));
-- Limit membership updates to role and group, not immutable membership keys.
revoke update on public.board_members from authenticated;
grant update(role,section_name) on public.board_members to authenticated;
