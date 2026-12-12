begin;
create table public.hub_library_test_posts (
  id uuid primary key,
  realm text not null check (realm in ('hub-test','hotfix-43r02')),
  owner_id text not null check (char_length(owner_id) between 1 and 128),
  author_name text not null check (char_length(author_name) between 1 and 80),
  channel text not null check (channel in ('templates','experience','questions')),
  title text not null check (char_length(title) between 1 and 160),
  blocks jsonb not null check (jsonb_typeof(blocks)='array' and jsonb_array_length(blocks)<=80),
  tags jsonb not null check (jsonb_typeof(tags)='array' and jsonb_array_length(tags)<=8),
  attachments jsonb not null check (jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=5),
  draft boolean not null default true,
  revision integer not null default 1 check (revision>0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index hub_library_test_owner on public.hub_library_test_posts(realm,owner_id,updated_at desc);
create index hub_library_test_shared on public.hub_library_test_posts(realm,updated_at desc) where not draft;
alter table public.hub_library_test_posts enable row level security;
revoke all on public.hub_library_test_posts from public, anon, authenticated, service_role;
grant select, insert on public.hub_library_test_posts to service_role;
grant update (channel,title,blocks,tags,attachments,draft,revision,updated_at) on public.hub_library_test_posts to service_role;
commit;
