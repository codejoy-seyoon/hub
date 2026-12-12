-- 기존 직원 표에 적용한다. 운영 지정을 자동으로 복제하지 않는다.
begin;
alter table public.hub_training_staff_test add column if not exists is_master boolean not null default false;
create unique index if not exists hub_training_staff_test_one_master
  on public.hub_training_staff_test(is_master) where is_master and revoked_at is null;
commit;
