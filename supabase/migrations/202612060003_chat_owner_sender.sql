begin;

create or replace function private.chat_fill_sender_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The server-only owner route may explicitly set this display name.
  -- Browser roles can only insert the body column, never sender_name.
  if new.sender_id is null and new.sender_name = '站主' then
    return new;
  end if;

  select coalesce(nullif(btrim(profile.display_name), ''), '成员')
  into new.sender_name
  from public.profiles as profile
  where profile.id = new.sender_id;

  if new.sender_name is null then
    new.sender_name := '成员';
  end if;
  return new;
end;
$$;

commit;
