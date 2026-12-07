begin;

-- Base content tables for the public site. All browser traffic goes through
-- Next.js API routes, which authenticate their own writes before using the
-- server-only Supabase key. Browser roles therefore receive no table grants.

create table if not exists public.wall_posts (
  id text primary key default gen_random_uuid()::text,
  content text not null,
  author text not null default '匿名',
  tag text,
  media jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint wall_posts_media_array_check check (jsonb_typeof(media) = 'array')
);

create table if not exists public.articles (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  summary text,
  content text,
  cover_url text,
  tags text,
  status text not null default 'published',
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.timeline_entries (
  id text primary key default gen_random_uuid()::text,
  category text not null,
  title text not null,
  content_type text not null,
  content text,
  description text,
  file_url text,
  file_name text,
  link_url text,
  entry_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.credentials (
  id text primary key default gen_random_uuid()::text,
  type text not null,
  title text not null,
  description text,
  file_url text,
  file_name text,
  credential_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.note_subjects (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  summary text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.note_entries (
  id text primary key default gen_random_uuid()::text,
  subject_id text not null,
  title text not null,
  content text,
  media jsonb not null default '[]'::jsonb,
  note_date timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint note_entries_media_array_check check (jsonb_typeof(media) = 'array')
);

create table if not exists public.profile_intro (
  id text primary key default 'default',
  content text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.profile_tags (
  id text primary key default gen_random_uuid()::text,
  label text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists wall_posts_created_at_idx
  on public.wall_posts (created_at desc);

create index if not exists articles_published_at_idx
  on public.articles (published_at desc);
create index if not exists articles_status_published_at_idx
  on public.articles (status, published_at desc);

create index if not exists timeline_entries_created_at_idx
  on public.timeline_entries (created_at desc, entry_date desc);
create index if not exists timeline_entries_category_created_at_idx
  on public.timeline_entries (category, created_at desc);

create index if not exists credentials_created_at_idx
  on public.credentials (created_at asc);

create index if not exists note_subjects_created_at_idx
  on public.note_subjects (created_at desc);
create index if not exists note_entries_subject_date_idx
  on public.note_entries (subject_id, note_date desc, created_at desc);

create index if not exists profile_tags_sort_order_idx
  on public.profile_tags (sort_order asc, created_at asc);

alter table public.wall_posts enable row level security;
alter table public.articles enable row level security;
alter table public.timeline_entries enable row level security;
alter table public.credentials enable row level security;
alter table public.note_subjects enable row level security;
alter table public.note_entries enable row level security;
alter table public.profile_intro enable row level security;
alter table public.profile_tags enable row level security;

revoke all on table public.wall_posts from public, anon, authenticated;
revoke all on table public.articles from public, anon, authenticated;
revoke all on table public.timeline_entries from public, anon, authenticated;
revoke all on table public.credentials from public, anon, authenticated;
revoke all on table public.note_subjects from public, anon, authenticated;
revoke all on table public.note_entries from public, anon, authenticated;
revoke all on table public.profile_intro from public, anon, authenticated;
revoke all on table public.profile_tags from public, anon, authenticated;

grant select, insert, update, delete on table public.wall_posts to service_role;
grant select, insert, update, delete on table public.articles to service_role;
grant select, insert, update, delete on table public.timeline_entries to service_role;
grant select, insert, update, delete on table public.credentials to service_role;
grant select, insert, update, delete on table public.note_subjects to service_role;
grant select, insert, update, delete on table public.note_entries to service_role;
grant select, insert, update, delete on table public.profile_intro to service_role;
grant select, insert, update, delete on table public.profile_tags to service_role;

commit;
