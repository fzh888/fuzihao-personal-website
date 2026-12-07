begin;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'note_entries_subject_id_fkey'
      and conrelid = 'public.note_entries'::regclass
  ) then
    alter table public.note_entries
      add constraint note_entries_subject_id_fkey
      foreign key (subject_id)
      references public.note_subjects(id)
      on delete cascade
      not valid;
  end if;
end;
$$;

alter table public.note_entries
  validate constraint note_entries_subject_id_fkey;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'timeline_entries_category_check'
      and conrelid = 'public.timeline_entries'::regclass
  ) then
    alter table public.timeline_entries
      add constraint timeline_entries_category_check
      check (category in ('learning', 'portfolio')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'timeline_entries_content_type_check'
      and conrelid = 'public.timeline_entries'::regclass
  ) then
    alter table public.timeline_entries
      add constraint timeline_entries_content_type_check
      check (content_type in ('text', 'image', 'video', 'document', 'link')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'timeline_entries_title_check'
      and conrelid = 'public.timeline_entries'::regclass
  ) then
    alter table public.timeline_entries
      add constraint timeline_entries_title_check
      check (char_length(btrim(title)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'credentials_type_check'
      and conrelid = 'public.credentials'::regclass
  ) then
    alter table public.credentials
      add constraint credentials_type_check
      check (type in ('award', 'certificate')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'credentials_title_check'
      and conrelid = 'public.credentials'::regclass
  ) then
    alter table public.credentials
      add constraint credentials_title_check
      check (char_length(btrim(title)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'articles_status_check'
      and conrelid = 'public.articles'::regclass
  ) then
    alter table public.articles
      add constraint articles_status_check
      check (status in ('draft', 'published')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'articles_title_check'
      and conrelid = 'public.articles'::regclass
  ) then
    alter table public.articles
      add constraint articles_title_check
      check (char_length(btrim(title)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'wall_posts_content_check'
      and conrelid = 'public.wall_posts'::regclass
  ) then
    alter table public.wall_posts
      add constraint wall_posts_content_check
      check (char_length(btrim(content)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'note_subjects_name_check'
      and conrelid = 'public.note_subjects'::regclass
  ) then
    alter table public.note_subjects
      add constraint note_subjects_name_check
      check (char_length(btrim(name)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'note_entries_title_check'
      and conrelid = 'public.note_entries'::regclass
  ) then
    alter table public.note_entries
      add constraint note_entries_title_check
      check (char_length(btrim(title)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profile_tags_label_check'
      and conrelid = 'public.profile_tags'::regclass
  ) then
    alter table public.profile_tags
      add constraint profile_tags_label_check
      check (char_length(btrim(label)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profile_intro_singleton_check'
      and conrelid = 'public.profile_intro'::regclass
  ) then
    alter table public.profile_intro
      add constraint profile_intro_singleton_check
      check (id = 'default') not valid;
  end if;
end;
$$;

alter table public.timeline_entries
  validate constraint timeline_entries_category_check;
alter table public.timeline_entries
  validate constraint timeline_entries_content_type_check;
alter table public.timeline_entries
  validate constraint timeline_entries_title_check;
alter table public.credentials
  validate constraint credentials_type_check;
alter table public.credentials
  validate constraint credentials_title_check;
alter table public.articles
  validate constraint articles_status_check;
alter table public.articles
  validate constraint articles_title_check;
alter table public.wall_posts
  validate constraint wall_posts_content_check;
alter table public.note_subjects
  validate constraint note_subjects_name_check;
alter table public.note_entries
  validate constraint note_entries_title_check;
alter table public.profile_tags
  validate constraint profile_tags_label_check;
alter table public.profile_intro
  validate constraint profile_intro_singleton_check;

create unique index if not exists profile_tags_label_ci_uidx
  on public.profile_tags (lower(btrim(label)));

create or replace function public.reorder_profile_tags(p_ids text[])
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  tag_count integer;
  unique_input_count integer;
  matched_count integer;
begin
  select count(*) into tag_count from public.profile_tags;
  select count(distinct input_id) into unique_input_count
  from unnest(p_ids) as input_id;
  select count(*) into matched_count
  from public.profile_tags
  where id = any(p_ids);

  if cardinality(p_ids) <> tag_count
     or unique_input_count <> tag_count
     or matched_count <> tag_count then
    raise exception 'profile tag ids must contain every tag exactly once'
      using errcode = '22023';
  end if;

  update public.profile_tags as tag
  set sort_order = ordered.ordinality
  from unnest(p_ids) with ordinality as ordered(id, ordinality)
  where tag.id = ordered.id;
end;
$$;

revoke all on function public.reorder_profile_tags(text[]) from public;
revoke all on function public.reorder_profile_tags(text[]) from anon;
revoke all on function public.reorder_profile_tags(text[]) from authenticated;
grant execute on function public.reorder_profile_tags(text[]) to service_role;

commit;
