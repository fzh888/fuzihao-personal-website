begin;

-- Guests may read the public chat feed, but never the member directory,
-- authentication identifiers, recall metadata, or write path.
grant select (
  id,
  title,
  announcement,
  members_can_send,
  updated_at
) on table public.chat_room to anon;

grant select (
  id,
  sender_name,
  body,
  status,
  created_at
) on table public.chat_messages to anon;

do $$
begin
  if not exists (
    select 1
    from pg_policy
    where polname = 'chat_room_public_read'
      and polrelid = 'public.chat_room'::regclass
  ) then
    create policy chat_room_public_read
    on public.chat_room for select
    to anon, authenticated
    using (true);
  end if;

  if not exists (
    select 1
    from pg_policy
    where polname = 'chat_messages_public_read'
      and polrelid = 'public.chat_messages'::regclass
  ) then
    create policy chat_messages_public_read
    on public.chat_messages for select
    to anon, authenticated
    using (true);
  end if;
end;
$$;

commit;
