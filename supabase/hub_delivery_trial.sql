-- 테스트 전용. 지정 계정 한 명의 현재 브라우저 한 대에 대해 단 한 번만 발송권을 획득한다.
begin;
create or replace function public.hub_trial_push_test(p_actor text,p_browser text,p_email_hash text)
returns jsonb language plpgsql set search_path='' as $$
declare target public.hub_push_devices_test%rowtype; nid uuid; jid uuid; inserted int;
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
  if inserted=0 then return null; end if;
  insert into public.hub_notifications(pay_user_id,source,event_id,title,body,href)
    values(p_actor,'hq','test:push:131','BNI Hub 테스트 알림','이 기기에 푸시 알림이 도착했습니다.','/notifications') returning id into nid;
  insert into public.hub_delivery_jobs_test(notification_id,channel,device_id,state,tries)
    values(nid,'push',target.id,'working',1) returning id into jid;
  return jsonb_build_object('notification',nid,'job',jid,'subscription',target.subscription);
end $$;
revoke all on function public.hub_trial_push_test(text,text,text) from public,anon,authenticated;
grant execute on function public.hub_trial_push_test(text,text,text) to service_role;
commit;
