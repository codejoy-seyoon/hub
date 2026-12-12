-- 운영 전환용. 공용 Pay나 테스트 환경에는 실행하지 않는다.
-- Hub의 실제 결제 활성화 전에 별도 승인을 받아 적용한다.
begin;
create or replace function public.hub_claim_training_seat(p_order uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  ticket store.orders%rowtype;
  event jsonb;
  course text;
  seats integer;
  used bigint;
begin
  select * into ticket from store.orders where id=p_order and domain='training' for update;
  if not found or ticket.status<>'pending_payment' or ticket.fulfillment ? 'seatClaimed' then return 'unavailable'; end if;
  course:=ticket.fulfillment->>'trainingId';
  -- 같은 교육의 마지막 자리와 정원 변경은 한 줄로 처리한다.
  select content into event from public.hub_training_events where id=course and deleted_at is null for update;
  if not found or event->>'capacity' is null or event->>'price' is null
    or (event->>'price')::bigint<>ticket.total_amount
    or (event->>'endDate')::date < (now() at time zone 'Asia/Seoul')::date
    or (event->>'endDate')::date = (now() at time zone 'Asia/Seoul')::date
      and not (event->>'allDay')::boolean and (event->>'end')::time < (now() at time zone 'Asia/Seoul')::time
    then return 'unavailable'; end if;
  if event->>'deadline' is not null and (event->>'deadline')::timestamp <= (clock_timestamp() at time zone 'Asia/Seoul')
    then return 'full'; end if;
  seats:=(event->>'capacity')::integer;
  select count(*) into used from store.orders o
    where o.domain='training' and (
      (o.fulfillment->>'trainingId'=course and o.status='pending_payment' and o.fulfillment ? 'seatClaimed')
      or (o.status='paid' and (
        exists(select 1 from store.enrollments e where e.order_id=o.id and e.training_id=course and e.status='enrolled')
        or (o.fulfillment->>'trainingId'=course and not exists(select 1 from store.enrollments e where e.order_id=o.id))
      )));
  if used>=seats then return 'full'; end if;
  update store.orders set fulfillment=fulfillment||jsonb_build_object('seatClaimed',now()) where id=p_order;
  return 'ok';
end;
$$;
revoke all on function public.hub_claim_training_seat(uuid) from public,anon,authenticated;
grant execute on function public.hub_claim_training_seat(uuid) to service_role;
commit;
