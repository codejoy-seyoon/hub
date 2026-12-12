-- 테스트 전용. 기본 1회. 별도 승인으로 기존 작업 하나를 retry로 바꾼 경우에만 동일 기기에 한 번 재시도한다.
begin;
create or replace function public.hub_trial_push_test(p_actor text,p_browser text,p_email_hash text)
returns jsonb language plpgsql set search_path='' as $$
declare target public.hub_push_devices_test%rowtype; nid uuid; jid uuid; inserted int; approved uuid;
begin
  select d.* into target from public.hub_push_devices_test d
    join public.hub_training_staff_test s using (pay_user_id)
    join public.pay_user u on u.bubble_id=d.pay_user_id
    where d.browser_hash=p_browser and d.pay_user_id=p_actor and s.revoked_at is null and s.is_master
    and encode(sha256(convert_to(lower(trim(u.email)),'UTF8')),'hex')=p_email_hash
    and exists(select 1 from public.hub_accounts a where a.pay_user_id=p_actor and a.revoked_at is null)
    for update of d;
  if target.id is null then raise exception 'invalid target'; end if;
  insert into public.hub_campaigns_test(id,author,segment,signature,recipients)
    values('00000000-0000-4000-8000-000000000131',p_actor,'self-test',p_browser,1)
    on conflict do nothing;
  get diagnostics inserted=row_count;
  if inserted=0 then
    update public.hub_delivery_jobs_test j set state='working',tries=2,updated_at=now()
      from public.hub_notifications n,public.hub_campaigns_test c
      where n.id=j.notification_id and n.pay_user_id=p_actor and n.event_id='test:push:131' and n.source='hq'
      and c.id='00000000-0000-4000-8000-000000000131' and c.author=p_actor and c.signature=p_browser
      and j.channel='push' and j.device_id=target.id and j.state='retry' and j.tries=1
      returning n.id,j.id into nid,jid;
    if jid is null then
      -- 별도 승인 건만 15분간 사용. 승인 시 확인한 등록 번호와 현재 브라우저가 모두 일치해야 한다.
      update public.hub_campaigns_test grant_row set recipients=1
        where grant_row.segment='device-test' and grant_row.author=p_actor
        and grant_row.signature=(target.id::text||':'||p_browser) and grant_row.recipients=0
        and grant_row.created_at>=target.registered_at
        and grant_row.created_at between now()-interval '15 minutes' and now()
        and exists (
          select 1 from public.hub_delivery_jobs_test j
          join public.hub_notifications n on n.id=j.notification_id
          join public.hub_campaigns_test c on c.id='00000000-0000-4000-8000-000000000131'
          where n.pay_user_id=p_actor and n.source='hq' and n.event_id='test:push:131'
          and c.author=p_actor and c.segment='self-test'
          and j.channel='push' and j.state='accepted'
          and ((j.device_id=target.id and c.signature=p_browser) or
            (target.registered_at>j.updated_at and not exists (
              select 1 from public.hub_push_devices_test old where old.id=j.device_id
            ) and not exists (
              select 1 from public.hub_push_devices_test other where other.pay_user_id=p_actor and other.id<>target.id
            )))
        ) returning grant_row.id into approved;
      if approved is null then return null; end if;
      insert into public.hub_notifications(pay_user_id,source,event_id,title,body,href)
        values(p_actor,'hq','campaign:'||approved,'BNI Hub 테스트 알림','이 기기의 푸시 수신을 확인하기 위한 테스트입니다.','/notifications') returning id into nid;
      insert into public.hub_delivery_jobs_test(notification_id,channel,device_id,state,tries)
        values(nid,'push',target.id,'working',1) returning id into jid;
      return jsonb_build_object('notification',nid,'job',jid,'subscription',target.subscription,'attempt',1);
    end if;
    update public.hub_notifications set body='이 기기의 푸시 수신을 확인하기 위한 테스트입니다.'
      where id=nid and body='이 기기에 푸시 알림이 도착했습니다.';
    return jsonb_build_object('notification',nid,'job',jid,'subscription',target.subscription,'attempt',2);
  end if;
  insert into public.hub_notifications(pay_user_id,source,event_id,title,body,href)
    values(p_actor,'hq','test:push:131','BNI Hub 테스트 알림','이 기기의 푸시 수신을 확인하기 위한 테스트입니다.','/notifications') returning id into nid;
  insert into public.hub_delivery_jobs_test(notification_id,channel,device_id,state,tries)
    values(nid,'push',target.id,'working',1) returning id into jid;
  return jsonb_build_object('notification',nid,'job',jid,'subscription',target.subscription,'attempt',1);
end $$;
revoke all on function public.hub_trial_push_test(text,text,text) from public,anon,authenticated;
grant execute on function public.hub_trial_push_test(text,text,text) to service_role;
commit;
