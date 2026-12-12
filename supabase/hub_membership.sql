-- 수기 대조한 현역 명단. Pay 수집 원본을 변경하지 않는다.
begin;
create table if not exists public.hub_member_roster (
  pay_user_id text primary key references public.pay_user(bubble_id),
  connect_member_id text not null unique check (connect_member_id ~ '^[0-9]+$'),
  membership_order_id text not null unique references public.pay_order(bubble_id),
  checked_at timestamptz not null,
  valid_until timestamptz not null check (valid_until>checked_at),
  revoked_at timestamptz
);
alter table public.hub_member_roster enable row level security;
revoke all on public.hub_member_roster from public, anon, authenticated;
grant select,insert,update on public.hub_member_roster to service_role;

-- 전체 명단이나 타인의 ID를 받지 않고 이 세션의 자격만 반환한다.
create or replace function public.hub_current_membership() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (
    select a.pay_user_id, r.checked_at, r.valid_until, r.revoked_at,
           o.modified_at, o.status_payment, o.success_at, o.is_delete, o.refund_at, o.refund_amount,
           exists (
             select 1 from public.pay_form_membership m
             where m.bubble_id=o.form_membership_id and m.order_id=o.bubble_id and m.user_id=a.pay_user_id
               and m.status_submit='제출 완료' and m.is_delete='아니오'
             union all
             select 1 from public.pay_form_renewal f
             where f.bubble_id=o.form_renewal_id and f.order_id=o.bubble_id and f.user_id=a.pay_user_id
               and f.status_submit='제출 완료' and f.is_delete='아니오'
           ) as submitted
    from public.hub_accounts a
    join public.hub_member_roster r on r.pay_user_id=a.pay_user_id
    join public.pay_order o on o.bubble_id=r.membership_order_id and o.user_id=a.pay_user_id
    where a.auth_user_id=auth.uid() and a.revoked_at is null
  )
  select jsonb_build_object(
    'payUserId',pay_user_id, 'accountStatus','active',
    'applicationStatus',case when submitted then 'submitted' else 'not_submitted' end,
    'membershipPaymentStatus',case
      when status_payment='취소/환불' or refund_at is not null or coalesce(refund_amount,0)<>0 then 'refunded'
      when status_payment='결제 완료' and is_delete='아니오' and success_at is not null then 'paid'
      else 'unpaid' end,
    'membershipStatus',case when revoked_at is not null then 'withdrawn'
      when checked_at>now() then 'pending' when valid_until<=now() then 'expired' else 'active' end,
    -- Pay의 실제 임원 임기 확인 전에는 일반 멤버 자격만 제공한다.
    'executiveMember',false,
    'revision',floor(extract(epoch from greatest(checked_at,modified_at)))::bigint
  ) from me
$$;
revoke all on function public.hub_current_membership() from public, anon;
grant execute on function public.hub_current_membership() to authenticated;
commit;
