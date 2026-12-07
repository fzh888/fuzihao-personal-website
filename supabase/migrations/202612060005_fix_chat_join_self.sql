begin;

create or replace function public.chat_join_self()
returns table (
  user_id uuid,
  role text,
  status text,
  muted_until timestamptz,
  joined_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller auth.users%rowtype;
  owner_email text;
  display_name text;
  member_role text;
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select auth_user.*
  into caller
  from auth.users as auth_user
  where auth_user.id = (select auth.uid());

  if not found then
    raise exception 'authenticated user not found' using errcode = '42501';
  end if;
  if coalesce(caller.is_anonymous, false) then
    raise exception 'anonymous accounts cannot join chat' using errcode = '42501';
  end if;
  if caller.email_confirmed_at is null then
    raise exception 'email confirmation required' using errcode = '42501';
  end if;

  select lower(btrim(settings.owner_email))
  into owner_email
  from private.chat_settings as settings
  where settings.id = 'main';

  display_name := coalesce(
    nullif(btrim(caller.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(caller.email, ''), '@', 1), ''),
    '成员'
  );

  insert into public.profiles (id, display_name)
  values (caller.id, left(display_name, 60))
  on conflict (id) do nothing;

  member_role := case
    when lower(btrim(coalesce(caller.email, ''))) = owner_email then 'owner'
    else 'member'
  end;

  insert into public.chat_members (user_id, role, status)
  values (caller.id, member_role, 'active')
  on conflict on constraint chat_members_pkey do nothing;

  select member.role into member_role
  from public.chat_members as member
  where member.user_id = caller.id
  for update;

  if member_role = 'owner'
    and lower(btrim(coalesce(caller.email, ''))) = owner_email
  then
    update public.chat_members as member
    set role = 'owner',
        status = 'active',
        muted_until = null,
        updated_at = now()
    where member.user_id = caller.id;
  elsif exists (
    select 1
    from public.chat_members as member
    where member.user_id = caller.id
      and member.status = 'banned'
  ) then
    raise exception 'member removed from chat' using errcode = '42501';
  end if;

  return query
  select member.user_id,
         member.role,
         member.status,
         member.muted_until,
         member.joined_at,
         member.updated_at
  from public.chat_members as member
  where member.user_id = caller.id;
end;
$$;

revoke all on function public.chat_join_self() from public, anon;
grant execute on function public.chat_join_self() to authenticated;

commit;
