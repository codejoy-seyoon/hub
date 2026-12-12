-- 테스트 Hub만 사용. 예약 작업·트리거를 만들지 않으며 Pay 원본은 읽기만 한다.
begin;
create table if not exists public.hub_push_devices_test (
  id uuid primary key default gen_random_uuid(),
  pay_user_id text not null references public.pay_user(bubble_id),
  browser_hash text not null unique, endpoint_hash text not null unique,
  subscription jsonb not null, registered_at timestamptz not null default now()
);
create index if not exists hub_device_owner_test on public.hub_push_devices_test(pay_user_id);
create table if not exists public.hub_delivery_jobs_test (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.hub_notifications(id) on delete cascade,
  channel text not null check(channel in ('push','sms')),
  device_id uuid, order_id uuid,
  state text not null default 'pending' check(state in ('pending','working','retry','accepted','review','expired','rejected','skipped')),
  tries int not null default 0, due_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct(notification_id,channel,device_id)
);
create index if not exists hub_job_due_test on public.hub_delivery_jobs_test(state,due_at);
create table if not exists public.hub_campaigns_test (
  id uuid primary key, author text not null, segment text not null, signature text not null,
  recipients integer not null, created_at timestamptz not null default now()
);
alter table public.hub_push_devices_test enable row level security;
alter table public.hub_delivery_jobs_test enable row level security;
alter table public.hub_campaigns_test enable row level security;
revoke all on public.hub_push_devices_test,public.hub_delivery_jobs_test,public.hub_campaigns_test from public,anon,authenticated;
grant all on public.hub_push_devices_test,public.hub_delivery_jobs_test,public.hub_campaigns_test to service_role;

-- 브라우저가 다른 계정으로 바뀌면 이전 기기 ID를 재사용하지 않는다.
create or replace function public.hub_register_push_test(p_user text,p_browser text,p_endpoint text,p_subscription jsonb)
returns uuid language plpgsql set search_path='' as $$
declare result uuid;
begin
  if not exists(select 1 from public.hub_accounts where pay_user_id=p_user and revoked_at is null)
    then raise exception 'not linked'; end if;
  if exists(select 1 from public.hub_push_devices_test where endpoint_hash=p_endpoint and browser_hash<>p_browser)
    then raise exception 'renew subscription'; end if;
  delete from public.hub_push_devices_test where browser_hash=p_browser and (pay_user_id<>p_user or endpoint_hash<>p_endpoint);
  insert into public.hub_push_devices_test(pay_user_id,browser_hash,endpoint_hash,subscription)
    values(p_user,p_browser,p_endpoint,p_subscription)
    on conflict(browser_hash) do update set subscription=excluded.subscription,registered_at=now()
      where hub_push_devices_test.pay_user_id=p_user and hub_push_devices_test.endpoint_hash=p_endpoint
    returning id into result;
  if result is null then raise exception 'device changed'; end if;
  return result;
end $$;

-- 같은 사건은 최초 한 번만 알림함과 기기별 대기열에 함께 넣는다.
create or replace function public.hub_enqueue_test(
  p_user text,p_source text,p_event text,p_title text,p_body text,p_path text,
  p_order uuid default null,p_time timestamptz default now()
) returns integer language plpgsql set search_path='' as $$
declare nid uuid;
begin
  if not exists(select 1 from public.hub_accounts where pay_user_id=p_user and revoked_at is null)
    then return 0; end if;
  insert into public.hub_notifications(pay_user_id,source,event_id,title,body,href,occurred_at)
    values(p_user,p_source,p_event,p_title,p_body,p_path,p_time)
    on conflict(source,event_id,pay_user_id) do nothing returning id into nid;
  if nid is null then return 0; end if;
  insert into public.hub_delivery_jobs_test(notification_id,channel,device_id)
    select nid,'push',id from public.hub_push_devices_test where pay_user_id=p_user;
  if p_order is not null and p_source not in ('pay','hq') then
    insert into public.hub_delivery_jobs_test(notification_id,channel,order_id) values(nid,'sms',p_order);
  end if;
  return 1;
end $$;

-- 발송 작업을 겹쳐 실행해도 하나의 작업은 한 프로세스만 받는다.
create or replace function public.hub_claim_test(p_sms boolean,p_push boolean,p_limit int default 8)
returns table(job uuid,attempt int,channel text,notification uuid,title text,body text,device uuid,subscription jsonb,phone text)
language plpgsql set search_path='' as $$
begin
  update public.hub_delivery_jobs_test j set state=case when j.channel='sms' or j.tries>=4 then 'review' else 'retry' end,updated_at=now()
    where j.state='working' and j.updated_at<now()-interval '3 minutes';
  update public.hub_delivery_jobs_test j set state='skipped',updated_at=now()
    from public.hub_notifications n where j.notification_id=n.id and j.state in ('pending','retry')
    and (n.created_at<now()-interval '24 hours' or
      not exists(select 1 from public.hub_accounts a where a.pay_user_id=n.pay_user_id and a.revoked_at is null)
      or (j.channel='push' and not exists(select 1 from public.hub_push_devices_test d where d.id=j.device_id and d.pay_user_id=n.pay_user_id)));
  return query with pick as (
    select j.id from public.hub_delivery_jobs_test j where j.state in ('pending','retry') and j.due_at<=now()
      and ((p_sms and j.channel='sms') or (p_push and j.channel='push'))
      order by j.due_at,j.id limit greatest(1,least(24,p_limit)) for update skip locked
  ), locked as (
    update public.hub_delivery_jobs_test j set state='working',tries=j.tries+1,updated_at=now()
      from pick where pick.id=j.id returning j.*
  )
  select j.id,j.tries,j.channel,n.id,n.title,n.body,j.device_id,d.subscription,o.customer_phone
    from locked j join public.hub_notifications n on n.id=j.notification_id
    left join public.hub_push_devices_test d on d.id=j.device_id and d.pay_user_id=n.pay_user_id
    left join store.orders o on o.id=j.order_id and o.status='paid' and exists(
      select 1 from public.hub_accounts a where a.auth_user_id=o.user_id and a.pay_user_id=n.pay_user_id and a.revoked_at is null);
end $$;

-- 관리자가 수신자 수를 먼저 확인한다. 미리 본 후 명단이나 등록 기기가 달라지면 재확인한다.
create or replace function public.hub_campaign_test(p_actor text,p_group text,p_filter text,p_title text,p_body text,p_path text,p_id uuid,p_confirm text default null)
returns jsonb language plpgsql set search_path='' as $$
declare people text[]; devices uuid[]; digest text; reachable int; total int; inserted int;
begin
  if not exists(select 1 from public.hub_training_staff_test s join public.hub_accounts a using(pay_user_id)
    where s.pay_user_id=p_actor and s.revoked_at is null and a.revoked_at is null)
    then raise exception 'staff only'; end if;
  if p_group not in ('all','chapter','training','person') or (p_group<>'all' and nullif(trim(p_filter),'') is null)
    then raise exception 'invalid group'; end if;
  select array_agg(distinct a.pay_user_id order by a.pay_user_id) into people
    from public.hub_accounts a join public.pay_user u on u.bubble_id=a.pay_user_id
    where a.revoked_at is null and (
      p_group='all' or (p_group='person' and (u.bubble_id=p_filter or lower(to_jsonb(u)->>'email')=lower(p_filter)))
      or (p_group='chapter' and coalesce(to_jsonb(u)->>'chapter_name',to_jsonb(u)->>'chapter')=p_filter)
      or (p_group='training' and exists(select 1 from store.enrollments e join store.orders o on e.order_id=o.id
        where o.user_id=a.auth_user_id and e.training_id=p_filter and e.status='enrolled' and o.status='paid' and o.domain='training')));
  total=coalesce(cardinality(people),0);
  if p_group='person' and total>1 then raise exception 'ambiguous account'; end if;
  select array_agg(d.id order by d.id),count(distinct d.pay_user_id) into devices,reachable
    from public.hub_push_devices_test d where d.pay_user_id=any(people)
    and (d.subscription->>'expirationTime' is null or (d.subscription->>'expirationTime')::numeric>extract(epoch from now())*1000);
  digest=encode(sha256(convert_to(jsonb_build_array(p_actor,p_group,p_filter,p_title,p_body,p_path,p_id,people,devices)::text,'UTF8')),'hex');
  if p_confirm is not null then
    if digest<>p_confirm or total=0 then raise exception 'audience changed'; end if;
    insert into public.hub_campaigns_test(id,author,segment,signature,recipients)
      values(p_id,p_actor,p_group,digest,total) on conflict do nothing;
    get diagnostics inserted=row_count;
    if inserted=1 then
      with added as (
        insert into public.hub_notifications(pay_user_id,source,event_id,title,body,href)
          select person,'hq','campaign:'||p_id,p_title,p_body,p_path from unnest(people) as person
          returning id,pay_user_id
      )
      insert into public.hub_delivery_jobs_test(notification_id,channel,device_id)
        select n.id,'push',d.id from added n join public.hub_push_devices_test d using(pay_user_id)
          where d.id=any(devices);
    elsif not exists(select 1 from public.hub_campaigns_test where id=p_id and signature=digest) then
      raise exception 'conflict';
    end if;
  end if;
  return jsonb_build_object('recipients',total,'reachable',reachable,'devices',coalesce(cardinality(devices),0),'digest',digest);
end $$;

create or replace function public.hub_chapter_choices_test()
returns table(label text) language sql stable set search_path='' as $$
  select distinct coalesce(to_jsonb(u)->>'chapter_name',to_jsonb(u)->>'chapter') as label
    from public.hub_accounts a join public.pay_user u on a.pay_user_id=u.bubble_id
    where a.revoked_at is null order by label
$$;

-- 읽음은 알림함 기준이다. 기기 잠금 화면 노출과 구분한다.
create or replace function public.hub_campaign_history_test()
returns table(id uuid,sent_at timestamptz,segment text,title text,body text,recipients int,
  devices bigint,accepted bigint,waiting bigint,issues bigint,read_count bigint)
language sql stable set search_path='' as $$
  with recent as (select * from public.hub_campaigns_test order by created_at desc limit 30)
  select c.id,c.created_at,c.segment,max(n.title),max(n.body),c.recipients,
    count(j.id),count(j.id) filter(where j.state='accepted'),
    count(j.id) filter(where j.state in ('pending','retry','working')),
    count(j.id) filter(where j.state in ('review','expired','skipped','rejected')),
    count(distinct n.id) filter(where n.read_at is not null)
  from recent c join public.hub_notifications n on n.source='hq' and
    n.event_id=case when c.segment='self-test' then 'test:push:131' else 'campaign:'||c.id end
  left join public.hub_delivery_jobs_test j on j.notification_id=n.id and j.channel='push'
  group by c.id,c.created_at,c.segment,c.recipients order by c.created_at desc
$$;

do $$
declare f regprocedure;
begin
  foreach f in array array[
    'public.hub_register_push_test(text,text,text,jsonb)'::regprocedure,
    'public.hub_enqueue_test(text,text,text,text,text,text,uuid,timestamptz)'::regprocedure,
    'public.hub_claim_test(boolean,boolean,int)'::regprocedure,
    'public.hub_chapter_choices_test()'::regprocedure,
    'public.hub_campaign_history_test()'::regprocedure,
    'public.hub_campaign_test(text,text,text,text,text,text,uuid,text)'::regprocedure
  ] loop
    execute format('revoke all on function %s from public,anon,authenticated',f);
    execute format('grant execute on function %s to service_role',f);
  end loop;
end $$;
commit;
