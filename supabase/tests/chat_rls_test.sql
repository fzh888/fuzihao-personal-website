begin;
select plan(18);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'member2@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'member@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'stranger@example.com');

insert into public.profiles (id, display_name)
values
  ('11111111-1111-1111-1111-111111111111', 'Owner'),
  ('22222222-2222-2222-2222-222222222222', 'Member Two'),
  ('33333333-3333-3333-3333-333333333333', 'Member'),
  ('44444444-4444-4444-4444-444444444444', 'Stranger')
on conflict (id) do update set display_name = excluded.display_name;

insert into public.chat_members (user_id, role, status)
values
  ('11111111-1111-1111-1111-111111111111', 'owner', 'active'),
  ('22222222-2222-2222-2222-222222222222', 'member', 'active'),
  ('33333333-3333-3333-3333-333333333333', 'member', 'active'),
  ('44444444-4444-4444-4444-444444444444', 'member', 'active')
on conflict (user_id) do update
set role = excluded.role,
    status = excluded.status,
    muted_until = null;

insert into public.chat_room (id, title, announcement, members_can_send)
values ('main', 'Test room', '', true)
on conflict (id) do update
set title = excluded.title,
    announcement = excluded.announcement,
    members_can_send = excluded.members_can_send;

insert into public.chat_messages (body)
values ('public preview');

set local role anon;
select results_eq(
  $$select body from public.chat_messages where body = 'public preview'$$,
  array['public preview'],
  'guest can read public chat messages'
);
select throws_ok(
  $$insert into public.chat_messages (body) values ('guest hello')$$,
  '42501',
  null,
  'guest cannot send chat messages'
);

set local role authenticated;
set local request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select results_eq(
  $$select body from public.chat_messages where body = 'public preview'$$,
  array['public preview'],
  'signed-in user without chat membership can still read public messages'
);
select throws_ok(
  $$insert into public.chat_messages (body) values ('stranger hello')$$,
  '42501',
  null,
  'signed-in user without chat membership cannot send messages'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select lives_ok(
  $$insert into public.chat_messages (body) values ('member hello')$$,
  'member can send ordinary text'
);
select throws_ok(
  $$insert into public.chat_messages (body) values ('https://example.com')$$,
  '23514',
  null,
  'member cannot send web links'
);
select throws_ok(
  $$insert into public.chat_messages (sender_id, body)
    values ('22222222-2222-2222-2222-222222222222', 'forged sender')$$,
  '42501',
  null,
  'member cannot forge the sender'
);
select throws_ok(
  $$insert into public.chat_messages (status, body)
    values ('recalled', 'forged status')$$,
  '42501',
  null,
  'member cannot forge message status'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select throws_ok(
  $$select public.chat_update_room('forbidden', '', true)$$,
  '42501',
  null,
  'ordinary member cannot edit owner-only room settings'
);
select throws_ok(
  $$select public.chat_remove_member('22222222-2222-2222-2222-222222222222')$$,
  '42501',
  null,
  'ordinary member cannot remove another member'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select lives_ok(
  $$select public.chat_set_member_mute(
    '33333333-3333-3333-3333-333333333333',
    10
  )$$,
  'owner can mute a member'
);
select throws_ok(
  $$select public.chat_set_member_mute(
    '11111111-1111-1111-1111-111111111111',
    10
  )$$,
  '42501',
  null,
  'owner cannot mute itself'
);
select lives_ok(
  $$select public.chat_unmute_member('33333333-3333-3333-3333-333333333333')$$,
  'owner can unmute a member'
);
select lives_ok(
  $$select public.chat_remove_member('33333333-3333-3333-3333-333333333333')$$,
  'owner can remove a member'
);
select lives_ok(
  $$select public.chat_restore_member('33333333-3333-3333-3333-333333333333')$$,
  'owner can restore a removed member'
);
select lives_ok(
  $$select public.chat_update_room('Updated room', 'Notice', false)$$,
  'owner can edit room settings and enable all-member mute'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select throws_ok(
  $$insert into public.chat_messages (body) values ('all muted')$$,
  '42501',
  null,
  'member cannot send while all-member mute is active'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select lives_ok(
  $$insert into public.chat_messages (body) values ('owner announcement')$$,
  'owner can still send during all-member mute'
);

rollback;
