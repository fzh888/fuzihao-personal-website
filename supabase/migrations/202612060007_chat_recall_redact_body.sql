begin;

update public.chat_messages
set body = '[该消息已撤回]'
where status in ('recalled', 'removed')
  and body <> '[该消息已撤回]';

create or replace function public.chat_recall_message(p_message_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  caller_role text;
  message_sender uuid;
  sender_role text;
begin
  if caller_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select member.role into caller_role
  from public.chat_members as member
  where member.user_id = caller_id
    and member.status in ('active', 'muted');

  if caller_role is null then
    raise exception 'active membership required' using errcode = '42501';
  end if;

  select message.sender_id into message_sender
  from public.chat_messages as message
  where message.id = p_message_id
    and message.status = 'visible'
  for update;

  if not found then
    raise exception 'message not found' using errcode = 'P0002';
  end if;

  select member.role into sender_role
  from public.chat_members as member
  where member.user_id = message_sender;

  if caller_role <> 'owner'
    and message_sender <> caller_id
    and not (caller_role = 'moderator' and sender_role = 'member')
  then
    raise exception 'not allowed to recall this message' using errcode = '42501';
  end if;

  update public.chat_messages
  set body = '[该消息已撤回]',
      status = 'recalled',
      recalled_at = now(),
      recalled_by = caller_id
  where id = p_message_id;
end;
$$;

revoke all on function public.chat_recall_message(bigint)
  from public, anon, authenticated;
grant execute on function public.chat_recall_message(bigint) to service_role;

commit;
