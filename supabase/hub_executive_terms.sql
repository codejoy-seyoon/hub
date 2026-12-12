-- 운영 승인 후 Hub에서만 사용하는 임기 자료. Pay 원본과 테스트용 본인 확인 함수를 변경하지 않는다.
-- Pay에서 확인한 임기의 원본 번호를 보존한다. 취소 시 해당 행의 revoked_at을 기록한다.
begin;
create table public.hub_executive_terms (
  pay_term_id text primary key check (length(pay_term_id) between 1 and 128),
  pay_user_id text not null references public.hub_member_roster(pay_user_id),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at>starts_at),
  verified_at timestamptz not null,
  revoked_at timestamptz
);
create index hub_executive_current on public.hub_executive_terms(pay_user_id,ends_at) where revoked_at is null;
alter table public.hub_executive_terms enable row level security;
revoke all on public.hub_executive_terms from public,anon,authenticated,service_role;
grant select,insert,update on public.hub_executive_terms to service_role;

-- 기존 회원·결제·환불 확인을 그대로 통과한 사람의 현재 임기만 인정한다.
create function public.hub_production_membership() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select public.hub_current_membership() as m)
  select m || jsonb_build_object('executiveMember',
    m->>'accountStatus'='active' and m->>'membershipStatus'='active' and
    m->>'applicationStatus'='submitted' and m->>'membershipPaymentStatus'='paid' and
    exists (select 1 from public.hub_executive_terms t
            where t.pay_user_id=m->>'payUserId' and t.revoked_at is null
              and t.verified_at<=now() and t.starts_at<=now() and now()<t.ends_at))
  from me where m is not null
$$;
revoke all on function public.hub_production_membership() from public,anon;
grant execute on function public.hub_production_membership() to authenticated;
commit;
