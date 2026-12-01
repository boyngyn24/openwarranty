-- Encrypted photos. The bucket is private and has no storage policies, so only the `api` Edge Function
-- (service role) can read or write it. Objects are ciphertext: the server never sees an image.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 716800, array['application/octet-stream'])
on conflict (id) do update
  set public = false, file_size_limit = 716800, allowed_mime_types = array['application/octet-stream'];

-- One row per stored photo, so per-wallet quotas do not need to list the bucket.
create table if not exists public.media_objects (
  address text not null check (address ~ '^0x[0-9a-f]{40}$'),
  doc_id text not null check (doc_id ~ '^[0-9a-f-]{32,40}$'),
  size integer not null check (size > 0 and size <= 716800),
  created_at timestamptz not null default now(),
  primary key (address, doc_id)
);

-- Cover photos attached to a shared passport. Unguessable id, ciphertext only, expires like a share link.
create table if not exists public.public_media (
  id text primary key,
  size integer not null check (size > 0 and size <= 204800),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '180 days')
);
create index if not exists public_media_expires_at_idx on public.public_media (expires_at);

alter table public.media_objects enable row level security;
alter table public.public_media enable row level security;
revoke all on table public.media_objects from anon, authenticated;
revoke all on table public.public_media from anon, authenticated;
