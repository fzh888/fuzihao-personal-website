begin;

-- Supabase secret keys bypass RLS through service_role, but table grants are
-- still enforced. Grant only the operations used by the owner-only API route.
grant select, update on table public.chat_members to service_role;
grant select on table public.profiles to service_role;
grant select, update on table public.chat_room to service_role;
grant select, insert, update on table public.chat_messages to service_role;
grant usage, select on sequence public.chat_messages_id_seq to service_role;

commit;
