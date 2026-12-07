begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
grant usage on schema private to service_role;

create table if not exists private.chat_settings (
  id text primary key,
  owner_email text not null,
  updated_at timestamptz not null default now(),
  constraint chat_settings_singleton_check check (id = 'main'),
  constraint chat_settings_owner_email_check
    check (char_length(btrim(owner_email)) between 3 and 320)
);

insert into private.chat_settings (id, owner_email)
values ('main', 'fuzihao888@qq.com')
on conflict (id) do nothing;

alter table private.chat_settings enable row level security;
revoke all on table private.chat_settings from public, anon, authenticated, service_role;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  display_name text not null default '新成员',
  bio text,
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_check
    check (char_length(btrim(display_name)) between 1 and 60)
);

create unique index if not exists profiles_username_ci_uidx
  on public.profiles (lower(btrim(username)))
  where username is not null;

create table if not exists public.chat_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member',
  status text not null default 'active',
  muted_until timestamptz,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chat_members_role_check
    check (role in ('owner', 'moderator', 'member')),
  constraint chat_members_status_check
    check (status in ('active', 'muted', 'banned')),
  constraint chat_members_mute_check
    check (
      (status = 'muted' and muted_until is not null)
      or (status <> 'muted' and muted_until is null)
    )
);

create index if not exists chat_members_role_status_idx
  on public.chat_members (role, status);

create table if not exists public.chat_room (
  id text primary key default 'main',
  title text not null default 'Banana 聊天室',
  announcement text not null default '',
  members_can_send boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint chat_room_singleton_check check (id = 'main'),
  constraint chat_room_title_check
    check (char_length(btrim(title)) between 1 and 80),
  constraint chat_room_announcement_check
    check (char_length(announcement) <= 1000)
);

alter table public.chat_room
  add column if not exists members_can_send boolean not null default true;

create index if not exists chat_room_updated_by_idx
  on public.chat_room (updated_by)
  where updated_by is not null;

insert into public.chat_room (id, title, announcement)
values ('main', 'Banana 聊天室', '')
on conflict (id) do nothing;

create or replace function private.chat_text_is_allowed(p_body text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    char_length(btrim(coalesce(p_body, ''))) between 1 and 2000
    and p_body !~* '(https?://|www\.|(?:ftp|ftps|file|javascript|data|mailto|tel):)'
    and p_body !~* '([a-z0-9-]+\.)+(ai|app|biz|cc|cn|co|com|dev|edu|gov|info|io|link|ly|me|net|online|org|site|tech|top|tv|xyz)([[:space:]/:?#,，。！？!?;；)）]|$)'
$$;

revoke all on function private.chat_text_is_allowed(text) from public, anon;
grant execute on function private.chat_text_is_allowed(text) to authenticated, service_role;

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  sender_id uuid default auth.uid() references auth.users(id) on delete set null,
  sender_name text not null,
  body text not null,
  status text not null default 'visible',
  created_at timestamptz not null default now(),
  recalled_at timestamptz,
  recalled_by uuid references auth.users(id) on delete set null,
  constraint chat_messages_body_check
    check (private.chat_text_is_allowed(body)),
  constraint chat_messages_status_check
    check (status in ('visible', 'recalled', 'removed'))
);

create index if not exists chat_messages_created_idx
  on public.chat_messages (created_at desc, id desc);
create index if not exists chat_messages_sender_idx
  on public.chat_messages (sender_id)
  where sender_id is not null;
create index if not exists chat_messages_recalled_by_idx
  on public.chat_messages (recalled_by)
  where recalled_by is not null;

create or replace function private.chat_current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select member.role
  from public.chat_members as member
  where member.user_id = (select auth.uid())
    and member.status in ('active', 'muted')
  limit 1
$$;

create or replace function private.chat_is_active_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chat_members as member
    where member.user_id = (select auth.uid())
      and member.status in ('active', 'muted')
  )
$$;

create or replace function private.chat_can_send()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select room.members_can_send or member.role in ('owner', 'moderator')
      from public.chat_members as member
      cross join public.chat_room as room
      where member.user_id = (select auth.uid())
        and (
          member.status = 'active'
          or (
            member.status = 'muted'
            and member.muted_until is not null
            and member.muted_until <= now()
          )
        )
        and room.id = 'main'
      limit 1
    ),
    false
  )
$$;

create or replace function private.chat_can_view_member_profile(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_user_id = (select auth.uid())
    or (
      (select private.chat_current_role()) = 'owner'
      and exists (
        select 1
        from public.chat_members as target
        where target.user_id = p_user_id
      )
    )
    or (
      (select private.chat_is_active_member())
      and exists (
        select 1
        from public.chat_members as target
        where target.user_id = p_user_id
          and target.status in ('active', 'muted')
      )
    )
$$;

revoke all on function private.chat_current_role() from public, anon, service_role;
revoke all on function private.chat_is_active_member() from public, anon, service_role;
revoke all on function private.chat_can_send() from public, anon, service_role;
revoke all on function private.chat_can_view_member_profile(uuid) from public, anon, service_role;

grant execute on function private.chat_current_role() to authenticated;
grant execute on function private.chat_is_active_member() to authenticated;
grant execute on function private.chat_can_send() to authenticated;
grant execute on function private.chat_can_view_member_profile(uuid) to authenticated;

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select, update on table public.profiles to authenticated;

drop policy if exists profiles_chat_read on public.profiles;
create policy profiles_chat_read
on public.profiles for select
to authenticated
using ((select private.chat_can_view_member_profile(id)));

drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

alter table public.chat_members enable row level security;
revoke all on table public.chat_members from anon, authenticated;
grant select on table public.chat_members to authenticated;

drop policy if exists chat_members_authenticated_read on public.chat_members;
drop policy if exists chat_members_member_read on public.chat_members;
create policy chat_members_member_read
on public.chat_members for select
to authenticated
using (
  user_id = (select auth.uid())
  or (
    (select private.chat_current_role()) = 'owner'
  )
  or (
    (select private.chat_is_active_member())
    and status in ('active', 'muted')
  )
);

alter table public.chat_room enable row level security;
revoke all on table public.chat_room from anon, authenticated;
grant select on table public.chat_room to authenticated;

drop policy if exists chat_room_member_read on public.chat_room;
create policy chat_room_member_read
on public.chat_room for select
to authenticated
using ((select private.chat_is_active_member()));

alter table public.chat_messages enable row level security;
revoke all on table public.chat_messages from anon, authenticated;
grant select, insert (body) on table public.chat_messages to authenticated;
grant usage, select on sequence public.chat_messages_id_seq to authenticated;

drop policy if exists chat_messages_member_read on public.chat_messages;
create policy chat_messages_member_read
on public.chat_messages for select
to authenticated
using ((select private.chat_is_active_member()));

drop policy if exists chat_messages_member_insert on public.chat_messages;
create policy chat_messages_member_insert
on public.chat_messages for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and status = 'visible'
  and (select private.chat_can_send())
);

create or replace function private.chat_fill_sender_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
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

revoke all on function private.chat_fill_sender_name() from public, anon, authenticated;

drop trigger if exists chat_messages_fill_sender_name on public.chat_messages;
create trigger chat_messages_fill_sender_name
before insert on public.chat_messages
for each row execute function private.chat_fill_sender_name();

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
  set status = 'recalled',
      recalled_at = now(),
      recalled_by = caller_id
  where id = p_message_id;
end;
$$;

create or replace function public.chat_set_member_mute(p_user_id uuid, p_minutes integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  caller_role text;
  target_role text;
begin
  if p_minutes < 1 or p_minutes > 10080 then
    raise exception 'mute duration must be between 1 and 10080 minutes' using errcode = '22023';
  end if;

  select member.role into caller_role
  from public.chat_members as member
  where member.user_id = caller_id
    and member.status = 'active';

  if caller_role not in ('owner', 'moderator') then
    raise exception 'moderator permission required' using errcode = '42501';
  end if;

  select member.role into target_role
  from public.chat_members as member
  where member.user_id = p_user_id
    and member.status in ('active', 'muted')
  for update;

  if target_role is null then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  if target_role = 'owner' then
    raise exception 'owner cannot be muted' using errcode = '42501';
  end if;
  if caller_role = 'moderator' and target_role = 'moderator' then
    raise exception 'moderator cannot mute another moderator' using errcode = '42501';
  end if;

  update public.chat_members
  set status = 'muted',
      muted_until = now() + make_interval(mins => p_minutes),
      updated_at = now()
  where user_id = p_user_id;
end;
$$;

create or replace function public.chat_unmute_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role text;
  target_role text;
begin
  select member.role into caller_role
  from public.chat_members as member
  where member.user_id = (select auth.uid())
    and member.status = 'active';

  if caller_role not in ('owner', 'moderator') then
    raise exception 'moderator permission required' using errcode = '42501';
  end if;

  select member.role into target_role
  from public.chat_members as member
  where member.user_id = p_user_id
    and member.status = 'muted'
  for update;

  if target_role is null then
    raise exception 'muted member not found' using errcode = 'P0002';
  end if;
  if caller_role = 'moderator' and target_role = 'moderator' then
    raise exception 'moderator cannot unmute another moderator' using errcode = '42501';
  end if;

  update public.chat_members
  set status = 'active',
      muted_until = null,
      updated_at = now()
  where user_id = p_user_id;
end;
$$;

create or replace function public.chat_remove_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role text;
  target_role text;
begin
  select member.role into caller_role
  from public.chat_members as member
  where member.user_id = (select auth.uid())
    and member.status = 'active';

  if caller_role not in ('owner', 'moderator') then
    raise exception 'moderator permission required' using errcode = '42501';
  end if;

  select member.role into target_role
  from public.chat_members as member
  where member.user_id = p_user_id
    and member.status in ('active', 'muted')
  for update;

  if target_role is null then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  if target_role = 'owner' then
    raise exception 'owner cannot be removed' using errcode = '42501';
  end if;
  if caller_role = 'moderator' and target_role = 'moderator' then
    raise exception 'moderator cannot remove another moderator' using errcode = '42501';
  end if;

  update public.chat_members
  set status = 'banned',
      muted_until = null,
      updated_at = now()
  where user_id = p_user_id;
end;
$$;

create or replace function public.chat_restore_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role text;
begin
  select member.role into caller_role
  from public.chat_members as member
  where member.user_id = (select auth.uid())
    and member.status = 'active';

  if caller_role <> 'owner' then
    raise exception 'owner permission required' using errcode = '42501';
  end if;

  update public.chat_members
  set status = 'active',
      muted_until = null,
      updated_at = now()
  where user_id = p_user_id
    and status = 'banned'
    and role <> 'owner';
end;
$$;

create or replace function public.chat_set_member_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  caller_role text;
  target_role text;
begin
  if p_role not in ('member', 'moderator') then
    raise exception 'role must be member or moderator' using errcode = '22023';
  end if;

  select member.role into caller_role
  from public.chat_members as member
  where member.user_id = caller_id
    and member.status = 'active';

  if caller_role <> 'owner' then
    raise exception 'owner permission required' using errcode = '42501';
  end if;

  select member.role into target_role
  from public.chat_members as member
  where member.user_id = p_user_id
    and member.status in ('active', 'muted')
  for update;

  if target_role is null then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  if target_role = 'owner' then
    raise exception 'owner role cannot be changed' using errcode = '42501';
  end if;

  update public.chat_members
  set role = p_role,
      updated_at = now()
  where user_id = p_user_id;
end;
$$;

drop function if exists public.chat_update_room(text, text);

create or replace function public.chat_update_room(
  p_title text,
  p_announcement text,
  p_members_can_send boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  caller_role text;
begin
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 80 then
    raise exception 'room title must be 1-80 characters' using errcode = '22023';
  end if;
  if char_length(coalesce(p_announcement, '')) > 1000 then
    raise exception 'announcement is too long' using errcode = '22023';
  end if;
  if p_members_can_send is null then
    raise exception 'members_can_send is required' using errcode = '22023';
  end if;

  select member.role into caller_role
  from public.chat_members as member
  where member.user_id = caller_id
    and member.status = 'active';

  if caller_role <> 'owner' then
    raise exception 'owner permission required' using errcode = '42501';
  end if;

  update public.chat_room
  set title = btrim(p_title),
      announcement = coalesce(p_announcement, ''),
      members_can_send = p_members_can_send,
      updated_by = caller_id,
      updated_at = now()
  where id = 'main';
end;
$$;

revoke all on function public.chat_recall_message(bigint) from public, anon;
revoke all on function public.chat_set_member_mute(uuid, integer) from public, anon;
revoke all on function public.chat_unmute_member(uuid) from public, anon;
revoke all on function public.chat_remove_member(uuid) from public, anon;
revoke all on function public.chat_restore_member(uuid) from public, anon;
revoke all on function public.chat_set_member_role(uuid, text) from public, anon;
revoke all on function public.chat_update_room(text, text, boolean) from public, anon;

grant execute on function public.chat_recall_message(bigint) to authenticated;
grant execute on function public.chat_set_member_mute(uuid, integer) to authenticated;
grant execute on function public.chat_unmute_member(uuid) to authenticated;
grant execute on function public.chat_remove_member(uuid) to authenticated;
grant execute on function public.chat_restore_member(uuid) to authenticated;
grant execute on function public.chat_set_member_role(uuid, text) to authenticated;
grant execute on function public.chat_update_room(text, text, boolean) to authenticated;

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

create or replace function private.handle_new_chat_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      '新成员'
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_chat_user() from public, anon, authenticated;

drop trigger if exists on_auth_chat_user_created on auth.users;
create trigger on_auth_chat_user_created
after insert on auth.users
for each row execute function private.handle_new_chat_user();

insert into public.profiles (id, display_name)
select
  auth_user.id,
  coalesce(
    nullif(btrim(auth_user.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(auth_user.email, ''), '@', 1), ''),
    '新成员'
  )
from auth.users as auth_user
on conflict (id) do nothing;

insert into public.chat_members (user_id, role, status)
select auth_user.id, 'member', 'active'
from auth.users as auth_user
where auth_user.email_confirmed_at is not null
  and coalesce(auth_user.is_anonymous, false) = false
on conflict (user_id) do nothing;

update public.chat_members as member
set role = 'owner',
    status = 'active',
    muted_until = null,
    updated_at = now()
from auth.users as auth_user
where member.user_id = auth_user.id
  and lower(btrim(coalesce(auth_user.email, ''))) = (
    select lower(btrim(owner_email))
    from private.chat_settings
    where id = 'main'
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) then
    create publication supabase_realtime;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_members'
  ) then
    alter publication supabase_realtime add table public.chat_members;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_room'
  ) then
    alter publication supabase_realtime add table public.chat_room;
  end if;
end;
$$;

commit;
