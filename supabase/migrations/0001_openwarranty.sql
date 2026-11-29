-- OpenWarranty backend tables.
-- Everything here is reached only through the `api` Edge Function (service role).
-- RLS is on with no policies and anon/authenticated lose all rights, so the public anon key can read nothing.

create table if not exists public.shares (
  id text primary key,
  ct text not null check (char_length(ct) between 24 and 98304),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '180 days')
);
create index if not exists shares_expires_at_idx on public.shares (expires_at);

create table if not exists public.backups (
  address text primary key check (address ~ '^0x[0-9a-f]{40}$'),
  blob text not null check (char_length(blob) between 24 and 1048576),
  rev integer not null default 1,
  size integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  n integer not null default 0,
  primary key (bucket, window_start)
);

alter table public.shares enable row level security;
alter table public.backups enable row level security;
alter table public.rate_limits enable row level security;

revoke all on table public.shares, public.backups, public.rate_limits from anon, authenticated;

-- true when the caller went over `p_max` hits inside the current `p_window`-second window
create or replace function public.hit_rate_limit(p_bucket text, p_window integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  ws timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window) * p_window);
  c integer;
begin
  insert into rate_limits (bucket, window_start, n) values (p_bucket, ws, 1)
  on conflict (bucket, window_start) do update set n = rate_limits.n + 1
  returning n into c;
  return c > p_max;
end;
$$;

-- optimistic concurrency: p_expected = 0 creates the row, otherwise it must equal the stored revision
create or replace function public.backup_put(p_address text, p_blob text, p_expected integer)
returns table (r_ok boolean, r_rev integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  cur integer;
begin
  select b.rev into cur from backups b where b.address = p_address for update;
  if not found then
    if p_expected <> 0 then
      return query select false, 0;
      return;
    end if;
    insert into backups (address, blob, rev, size) values (p_address, p_blob, 1, char_length(p_blob));
    return query select true, 1;
    return;
  end if;
  if cur <> p_expected then
    return query select false, cur;
    return;
  end if;
  update backups
     set blob = p_blob, rev = cur + 1, size = char_length(p_blob), updated_at = now()
   where address = p_address;
  return query select true, cur + 1;
end;
$$;

create or replace function public.cleanup_expired()
returns void
language sql
security definer
set search_path = public
as $$
  delete from shares where expires_at < now();
  delete from rate_limits where window_start < now() - interval '1 day';
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.backup_put(text, text, integer) from public, anon, authenticated;
revoke all on function public.cleanup_expired() from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.backup_put(text, text, integer) to service_role;
grant execute on function public.cleanup_expired() to service_role;
