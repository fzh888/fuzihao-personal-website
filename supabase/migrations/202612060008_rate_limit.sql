begin;

create table if not exists private.rate_limit_buckets (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);

create index if not exists rate_limit_buckets_window_idx
  on private.rate_limit_buckets (window_started_at);

alter table private.rate_limit_buckets enable row level security;
revoke all on table private.rate_limit_buckets
  from public, anon, authenticated, service_role;

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, retry_after integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  now_ts timestamptz := clock_timestamp();
  request_total integer;
  window_started timestamptz;
begin
  if p_key is null or p_key = '' or char_length(p_key) > 256 then
    raise exception 'invalid rate limit key' using errcode = '22023';
  end if;
  if p_limit < 1 or p_limit > 100000 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit policy' using errcode = '22023';
  end if;

  insert into private.rate_limit_buckets as buckets (
    bucket_key,
    window_started_at,
    request_count
  )
  values (p_key, now_ts, 1)
  on conflict (bucket_key) do update
  set
    request_count = case
      when buckets.window_started_at
        <= now_ts - make_interval(secs => p_window_seconds)
        then 1
      else buckets.request_count + 1
    end,
    window_started_at = case
      when buckets.window_started_at
        <= now_ts - make_interval(secs => p_window_seconds)
        then now_ts
      else buckets.window_started_at
    end
  returning buckets.request_count, buckets.window_started_at
    into request_total, window_started;

  if random() < 0.01 then
    delete from private.rate_limit_buckets
    where window_started_at < now_ts - interval '1 day';
  end if;

  return query
  select
    request_total <= p_limit,
    greatest(p_limit - request_total, 0),
    case
      when request_total > p_limit then greatest(
        1,
        ceil(
          extract(
            epoch from (
              window_started
              + make_interval(secs => p_window_seconds)
              - now_ts
            )
          )
        )::integer
      )
      else 0
    end;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer)
  to service_role;

commit;
