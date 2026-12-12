-- 테스트 Hub의 달력 전용. 기존 회원 연결은 참조만 한다.
begin;
create table public.hub_training_staff_test (
  pay_user_id text primary key references public.pay_user(bubble_id),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table public.hub_training_events_test (
  id text primary key,
  revision integer not null check (revision > 0),
  content jsonb,
  created_by text not null references public.hub_training_staff_test(pay_user_id),
  updated_by text not null references public.hub_training_staff_test(pay_user_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((content is null) = (deleted_at is not null)),
  check (content is null or (jsonb_typeof(content)='object' and content ? 'title' and content ? 'date'))
);
alter table public.hub_training_staff_test enable row level security;
alter table public.hub_training_events_test enable row level security;
revoke all on public.hub_training_staff_test, public.hub_training_events_test from public, anon, authenticated, service_role;
grant select on public.hub_training_staff_test to service_role;
grant select, insert, update (content,revision,updated_at,updated_by,deleted_at) on public.hub_training_events_test to service_role;
commit;
