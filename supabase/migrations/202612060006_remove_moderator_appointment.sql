begin;

-- Remove previously assigned ordinary-user moderators and the only database
-- endpoint that could appoint or demote them.
update public.chat_members
set role = 'member',
    updated_at = now()
where role = 'moderator';

revoke all on function public.chat_set_member_role(uuid, text)
  from public, anon, authenticated;

drop function if exists public.chat_set_member_role(uuid, text);

commit;
