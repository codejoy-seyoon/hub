-- 운영용 SQL의 뒷부분. 실행은 scripts/hub-delivery-schema.mjs 출력물 전체로만 한다.
-- 최초 실행 시점부터 수집한다. 반복 조회는 사건 키로 중복을 차단한다.
create table if not exists public.hub_delivery_cursor(
  singleton boolean primary key default true check(singleton),
  enabled_at timestamptz not null default now(), checked_at timestamptz not null default now()
);
alter table public.hub_delivery_cursor enable row level security;
revoke all on public.hub_delivery_cursor from public,anon,authenticated;
grant all on public.hub_delivery_cursor to service_role;
create or replace function public.hub_collect_events()
returns integer language plpgsql set search_path='' as $$
declare cutoff timestamptz; item record; total int:=0; label text;
begin
  insert into public.hub_delivery_cursor(singleton) values(true) on conflict do nothing;
  select greatest(enabled_at,checked_at-interval '24 hours') into cutoff from public.hub_delivery_cursor for update;
  -- 기존 Pay는 문자 발송 주체를 그대로 유지한다.
  for item in
    select distinct o.bubble_id,o.user_id,o.success_at
    from public.pay_order o join public.hub_accounts a on a.pay_user_id=o.user_id and a.revoked_at is null
    where o.status_payment='결제 완료' and o.success_at between cutoff and now()
      and o.is_delete='아니오' and o.refund_at is null and coalesce(o.refund_amount,0)=0
      and not exists(select 1 from public.hub_notifications n where n.source='pay'
        and n.pay_user_id=o.user_id and n.event_id='pay:paid:'||o.bubble_id)
  loop
    total:=total+public.hub_enqueue(item.user_id,'pay','pay:paid:'||item.bubble_id,
      'BNI Pay 결제 완료','결제가 완료되었습니다. 내 주문에서 확인해 주세요.','/orders',null,item.success_at);
  end loop;

  -- 예약은 결제와 확정 양쪽을 확인한 뒤 한 번만 안내한다.
  for item in
    select o.id,o.domain,a.pay_user_id,greatest(o.paid_at,r.confirmed_at) as event_time,
      case o.domain when 'reservation' then 'space' when 'training' then 'training'
        when 'event' then 'event' when 'stay' then 'stay' else 'store' end as source
    from store.orders o join public.hub_accounts a on a.auth_user_id=o.user_id and a.revoked_at is null
    left join lateral (select max(created_at) confirmed_at from store.reservations
      where order_id=o.id and status='confirmed') r on o.domain='reservation'
    where o.status='paid' and o.paid_at is not null and (o.domain<>'reservation' or r.confirmed_at is not null)
      and greatest(o.paid_at,r.confirmed_at) between cutoff and now()
      and not exists(select 1 from public.hub_notifications n where n.pay_user_id=a.pay_user_id
        and n.event_id='hub:paid:'||o.id)
  loop
    label:=case item.source when 'space' then '공간 예약 확정' when 'training' then '트레이닝 결제 완료'
      when 'stay' then '스테이 결제 완료' when 'event' then '이벤트 결제 완료' else '스토어 결제 완료' end;
    total:=total+public.hub_enqueue(item.pay_user_id,item.source,'hub:paid:'||item.id,label,
      '내 주문에서 상세 내역을 확인해 주세요.','/orders',item.id,item.event_time);
  end loop;
  update public.hub_delivery_cursor set checked_at=now();
  return total;
end $$;
revoke all on function public.hub_collect_events() from public,anon,authenticated;
grant execute on function public.hub_collect_events() to service_role;
commit;
