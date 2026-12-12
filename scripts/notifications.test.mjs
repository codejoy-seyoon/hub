import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { notificationHref, readSchema, encodeCursor, decodeCursor } from '../lib/notifications/model.ts';
import { installPlatform, installationBrowserLink } from '../lib/pwa/install-platform.ts';

test('알림 링크는 내부 경로와 지정한 서비스 HTTPS만 허용한다',()=>{
  for(const href of ['javascript:alert(1)','//evil.test','/\\evil.test','https://pay.bnikorea.com.evil.test/','https://a@pay.bnikorea.com/','https://pay.bnikorea.com:444/','/\nevil'])assert.equal(notificationHref(href),'/notifications');
  assert.equal(notificationHref('/training'),'/training');
  assert.equal(notificationHref('https://pay.bnikorea.com/'),'https://pay.bnikorea.com/');
});
test('읽음 요청에 회원 ID를 주입하거나 잘못된 페이지 기준을 보낼 수 없다',()=>{
  assert.equal(readSchema.safeParse({ids:[],payUserId:'other'}).success,false);
  assert.equal(readSchema.safeParse({before:'yesterday'}).success,false);
  const cursor={created_at:'2026-12-12T01:00:00+00:00',id:'00000000-0000-4000-8000-000000000001'};
  assert.deepEqual(decodeCursor(encodeCursor(cursor)),cursor);
  assert.throws(()=>decodeCursor(encodeURIComponent(JSON.stringify({...cursor,id:'x),or(id.eq.other)'}))));
});
test('아이폰·아이패드·인앱 브라우저 설치 안내를 구분한다',()=>{
  assert.equal(installPlatform('iPhone Safari'),'ios');
  assert.equal(installPlatform('Macintosh Safari',5),'ios');
  assert.equal(installPlatform('iPhone KAKAOTALK'),'in-app');
  assert.equal(installPlatform('Linux Android Chrome'),'android');
  assert.equal(installPlatform('Macintosh Safari'),'mac-safari');
});
test('미지원 창은 실제 브라우저 열기 링크를 제공하며 다른 화면의 주소를 전달하지 않는다',()=>{
  assert.equal(installationBrowserLink('Windows NT 10.0','https://hub.bnikorea.com/member?token=private')?.href,'microsoft-edge:https://hub.bnikorea.com/install');
  const android=installationBrowserLink('Android KAKAOTALK','https://hub.bnikorea.com')?.href;
  assert.match(android,/^intent:\/\/hub\.bnikorea\.com\/install#Intent;/);
  assert.match(android,/package=com\.android\.chrome/);
  assert.equal(installationBrowserLink('Windows NT Edg/158','https://hub.bnikorea.com'),null);
  assert.equal(installationBrowserLink('iPhone','https://hub.bnikorea.com'),null);
  assert.equal(installationBrowserLink('Windows NT','http://example.com'),null);
});
test('Supabase 스키마: 본인 접근·읽음·중복 방지·회수·새 알림 보존',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create schema auth;create table auth.users(id uuid primary key);create role anon;create role authenticated;create role service_role bypassrls;
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;
      create table public.pay_user(bubble_id text primary key);insert into public.pay_user values ('pay-a'),('pay-b');
      insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');`);
    const migration=await readFile(new URL('../supabase/hub_notifications.sql',import.meta.url),'utf8');
    await db.exec(migration);await db.exec(migration);
    await db.exec(`insert into public.hub_accounts(auth_user_id,pay_user_id) values ('00000000-0000-4000-8000-000000000001','pay-a'),('00000000-0000-4000-8000-000000000002','pay-b');`);
    const record=(id,event)=>db.query(`select public.hub_record_notification($1,'pay',$2,'결제 안내','테스트 안내') as id`,[id,event]);
    const first=(await record('pay-a','paid-1')).rows[0].id;
    assert.equal((await record('pay-a','paid-1')).rows[0].id,first);
    const other=(await record('pay-b','paid-1')).rows[0].id;
    const future=(await record('pay-a','paid-2')).rows[0].id;
    await db.query(`update public.hub_notifications set created_at=now()+interval '1 day' where id=$1`,[future]);
    await db.exec(`set role anon;`);
    await assert.rejects(db.query('select * from public.hub_notifications'));
    await assert.rejects(record('pay-a','unauthorized'));
    await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';`);
    assert.equal((await db.query('select * from public.hub_notifications')).rows.length,2);
    await assert.rejects(db.query(`update public.hub_notifications set title='changed'`));
    await assert.rejects(db.query(`insert into public.hub_accounts(auth_user_id,pay_user_id) values ('00000000-0000-4000-8000-000000000001','pay-b')`));
    assert.equal((await db.query(`select public.hub_read_notifications(array[$1::uuid]) as n`,[other])).rows[0].n,0);
    assert.equal((await db.query(`select public.hub_read_notifications(null,now()+interval '10 years') as n`)).rows[0].n,1);
    assert.equal((await db.query(`select id from public.hub_notifications where read_at is null`)).rows[0].id,future);
    assert.equal((await db.query(`select public.hub_read_notifications(array[$1::uuid]) as n`,[first])).rows[0].n,0);
    await db.exec(`reset role;update public.hub_accounts set revoked_at=now() where pay_user_id='pay-a';set role authenticated;`);
    assert.equal((await db.query(`select * from public.hub_notifications`)).rows.length,0);
    assert.equal((await db.query(`select public.hub_read_notifications(array[$1::uuid]) as n`,[future])).rows[0].n,0);
  }finally{await db.close();}
});
