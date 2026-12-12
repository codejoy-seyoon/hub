-- BNI Pay와 동일한 Supabase 프로젝트. 기존 pay_* 원본·수집 작업은 변경하지 않는다.
-- 사용자 매핑은 신뢰된 Pay SSO 처리기에서만 생성한다. 이메일 일치만으로 연결하지 않는다.
begin;
create table if not exists public.hub_accounts (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  pay_user_id text not null references public.pay_user(bubble_id),
  linked_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists hub_accounts_pay_user on public.hub_accounts(pay_user_id);
alter table public.hub_accounts enable row level security;
revoke all on public.hub_accounts from anon, authenticated;
grant select on public.hub_accounts to authenticated;
grant all on public.hub_accounts to service_role;
drop policy if exists hub_accounts_self on public.hub_accounts;
create policy hub_accounts_self on public.hub_accounts for select to authenticated
using (auth_user_id = auth.uid() and revoked_at is null);

create table if not exists public.hub_notifications (
  id uuid primary key default gen_random_uuid(),
  pay_user_id text not null references public.pay_user(bubble_id),
  source text not null check (source in ('pay','store','training','space','stay','event','library','community','hq')),
  event_id text not null check (length(event_id) between 1 and 200),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 2000),
  href text not null default '/notifications',
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (source, event_id, pay_user_id)
);
create index if not exists hub_notifications_inbox on public.hub_notifications(pay_user_id,created_at desc,id desc);
create index if not exists hub_notifications_unread on public.hub_notifications(pay_user_id) where read_at is null;
alter table public.hub_notifications enable row level security;
revoke all on public.hub_notifications from anon, authenticated;
grant select on public.hub_notifications to authenticated;
grant all on public.hub_notifications to service_role;
drop policy if exists hub_notifications_self on public.hub_notifications;
create policy hub_notifications_self on public.hub_notifications for select to authenticated
using (exists (select 1 from public.hub_accounts a where a.auth_user_id=auth.uid() and a.pay_user_id=hub_notifications.pay_user_id and a.revoked_at is null));

-- 조회 기준 시각 이전만 읽음 처리: 목록 확인 중 도착한 새 알림은 읽지 않음으로 남긴다.
create or replace function public.hub_read_notifications(p_ids uuid[] default null, p_before timestamptz default null)
returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_ids is null and p_before is null then raise exception 'ids or cutoff required'; end if;
  if cardinality(p_ids)>100 then raise exception 'too many ids'; end if;
  update public.hub_notifications n1 set read_at=now()
  where n1.read_at is null
    and exists (select 1 from public.hub_accounts a where a.auth_user_id=auth.uid() and a.pay_user_id=n1.pay_user_id and a.revoked_at is null)
    and ((p_ids is not null and n1.id=any(p_ids)) or (p_ids is null and n1.created_at<=least(p_before,now())));
  get diagnostics n=row_count;
  return n;
end $$;
revoke all on function public.hub_read_notifications(uuid[],timestamptz) from public,anon;
grant execute on function public.hub_read_notifications(uuid[],timestamptz) to authenticated;

create or replace function public.hub_notification_snapshot() returns timestamptz
language sql stable set search_path='' as $$ select now() $$;
revoke all on function public.hub_notification_snapshot() from public,anon;
grant execute on function public.hub_notification_snapshot() to authenticated;

-- 공통 수신함 입력. 신뢰된 서버에서만 실행하며 같은 사건 재시도는 한 건으로 유지한다.
-- 문자/푸시 발송은 별도 처리기에서 수행한다. 이 함수는 외부 메시지를 발송하지 않는다.
create or replace function public.hub_record_notification(
  p_pay_user_id text, p_source text, p_event_id text, p_title text, p_body text,
  p_href text default '/notifications', p_occurred_at timestamptz default now()
) returns uuid language plpgsql security definer set search_path='' as $$
declare notification_id uuid;
begin
  insert into public.hub_notifications(pay_user_id,source,event_id,title,body,href,occurred_at)
  values(p_pay_user_id,p_source,p_event_id,p_title,p_body,p_href,p_occurred_at)
  on conflict (source,event_id,pay_user_id) do nothing returning id into notification_id;
  if notification_id is null then
    select id into notification_id from public.hub_notifications where source=p_source and event_id=p_event_id and pay_user_id=p_pay_user_id;
  end if;
  return notification_id;
end $$;
revoke all on function public.hub_record_notification(text,text,text,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.hub_record_notification(text,text,text,text,text,text,timestamptz) to service_role;
commit;
