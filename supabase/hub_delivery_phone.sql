-- 테스트 Hub에서 사전에 대조한 본인 기기 한 쌍만 사용한다. 발송 승인은 별도로 기록한다.
begin;
create or replace function public.hub_trial_phone_push_test(p_actor text,p_browser text,p_email_hash text,p_grant uuid)
returns jsonb language plpgsql set search_path='' as $$
declare target public.hub_push_devices_test%rowtype; nid uuid; jid uuid;
begin
  select phone.* into target
  from public.hub_push_devices_test pc
  join public.hub_push_devices_test phone on phone.pay_user_id=pc.pay_user_id and phone.id<>pc.id
  join public.hub_training_staff_test s on s.pay_user_id=pc.pay_user_id
  join public.pay_user u on u.bubble_id=pc.pay_user_id
  join public.hub_campaigns_test c on c.author=pc.pay_user_id and c.id=p_grant
  where pc.pay_user_id=p_actor and pc.browser_hash=p_browser and s.revoked_at is null and s.is_master
    and encode(sha256(convert_to(lower(trim(u.email)),'UTF8')),'hex')=p_email_hash
    and exists(select 1 from public.hub_accounts a where a.pay_user_id=p_actor and a.revoked_at is null)
    and c.segment='phone-test' and c.recipients=0
    and c.signature=(pc.id::text||':'||pc.browser_hash||':'||phone.id::text||':'||phone.browser_hash)
    and c.created_at>=greatest(pc.registered_at,phone.registered_at)
    and c.created_at between now()-interval '15 minutes' and now()
    for update of pc,phone,c;
  if target.id is null then return null; end if;
  update public.hub_campaigns_test set recipients=1 where id=p_grant and recipients=0;
  if not found then return null; end if;
  insert into public.hub_notifications(pay_user_id,source,event_id,title,body,href)
    values(p_actor,'hq','campaign:'||p_grant,'BNI Hub 테스트 알림','이 기기의 푸시 수신을 확인하기 위한 테스트입니다.','/notifications') returning id into nid;
  insert into public.hub_delivery_jobs_test(notification_id,channel,device_id,state,tries)
    values(nid,'push',target.id,'working',1) returning id into jid;
  return jsonb_build_object('notification',nid,'job',jid,'subscription',target.subscription,'attempt',1);
end $$;
revoke all on function public.hub_trial_phone_push_test(text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.hub_trial_phone_push_test(text,text,text,uuid) to service_role;
commit;
