do $$
begin
  if not exists (
    select 1
    from storage.buckets
    where id = 'spaces'
  ) then
    raise exception 'O bucket spaces ainda não existe.';
  end if;
end $$;

update storage.buckets
set
  file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'spaces';

create table if not exists public.api_rate_limits (
  bucket_hash text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);

create index if not exists api_rate_limits_window_idx
  on public.api_rate_limits (window_started_at);

alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;
grant all on public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(
  p_bucket_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Rate limit parameters must be positive.';
  end if;

  insert into public.api_rate_limits as current_bucket (
    bucket_hash,
    window_started_at,
    request_count
  )
  values (p_bucket_hash, now(), 1)
  on conflict (bucket_hash) do update
  set
    window_started_at = case
      when current_bucket.window_started_at <= now() - make_interval(secs => p_window_seconds)
      then now()
      else current_bucket.window_started_at
    end,
    request_count = case
      when current_bucket.window_started_at <= now() - make_interval(secs => p_window_seconds)
      then 1
      else current_bucket.request_count + 1
    end
  returning request_count into current_count;

  delete from public.api_rate_limits
  where window_started_at < now() - interval '1 day';

  return current_count <= p_limit;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;
