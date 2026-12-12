begin;
create table public.hub_training_drafts (
  id uuid primary key,
  owner_id text not null references public.hub_training_staff(pay_user_id),
  revision integer not null default 1 check (revision>0),
  content jsonb check (content is null or jsonb_typeof(content)='object'),
  updated_at timestamptz not null default now()
);
create index hub_training_drafts_owner on public.hub_training_drafts(owner_id, updated_at desc) where content is not null;
create table public.hub_training_news (
  id uuid primary key,
  owner_id text not null references public.pay_user(bubble_id),
  author text not null check (char_length(author) between 1 and 100),
  staff boolean not null default false,
  category text not null check (category in ('공지','이벤트','자유','Q&A')),
  secret boolean not null default false,
  pinned boolean not null default false,
  content jsonb check (content is null or jsonb_typeof(content)='object'),
  revision integer not null default 1 check (revision>0),
  created_at timestamptz not null default now(),
  check (staff or category in ('자유','Q&A'))
);
create index hub_training_news_order on public.hub_training_news(pinned desc, created_at desc) where content is not null;
alter table public.hub_training_news enable row level security;
alter table public.hub_training_drafts enable row level security;
revoke all on public.hub_training_news, public.hub_training_drafts from public, anon, authenticated, service_role;
grant select, insert on public.hub_training_news, public.hub_training_drafts to service_role;
grant update(content,revision,updated_at) on public.hub_training_drafts to service_role;
grant update(content,revision,pinned) on public.hub_training_news to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('hub-training','hub-training',false,20971520,array['application/octet-stream']);
commit;
