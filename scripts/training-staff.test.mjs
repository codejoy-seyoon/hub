import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {blankEvent,calendarLabel,eventFields,commands,mergeEvents,onDate,scheduleTarget} from '../lib/training/calendar.ts';

const event={...blankEvent('2027-01-08'),title:'신규 멤버 교육',price:33000,capacity:30,who:'김강사',start:'19:00',end:'21:00'};
test('일정 한 줄, 무료·종일과 집계 불가 구분',()=>{
  assert.equal(calendarLabel(event,7),'[19:00] 신규 멤버 교육_김강사_33,000원_7/30');
  assert.match(calendarLabel({...event,allDay:true,price:0},null),/^\[종일\].+무료_–\/30$/);
});
test('잘못된 날짜, 시간, 링크, 가격·정원과 외부 권한 입력 거부',()=>{
  assert.equal(eventFields.safeParse(event).success,true);
  for(const bad of [{date:'2027-02-29'},{end:'19:00'},{start:'24:01'},{title:'  '},{capacity:0},{price:-1},{url:'javascript:alert(0)'},{url:'https://one@example.com'},{admin:true},{count:77}]){
    assert.equal(eventFields.safeParse({...event,...bad}).success,false);
  }
  assert.equal(commands.POST.safeParse({id:'t1',content:event}).success,false);
  assert.equal(commands.DELETE.safeParse({id:'t1',revision:0}).success,true);
  assert.equal(commands.PATCH.safeParse({id:'t1',content:event}).success,false);
});
test('여러 날의 일정과 기존 강좌 수정·삭제',()=>{
  const base=[{id:'t1',revision:0,...event}];
  const edit={id:'t1',revision:1,content:{...event,title:'개정',endDate:'2027-01-10'}};
  const rows=mergeEvents(base,[edit]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].title,'개정');
  for(const n of ['08','09','10'])assert.equal(onDate(rows[0],'2027-01-'+n),true);
  assert.equal(onDate(rows[0],'2027-01-11'),false);
  assert.deepEqual(mergeEvents(base,[{...edit,content:null}]),[]);
});
test('테스트·운영 직원 권한, 일정 표 격리와 수정 충돌 차단',async()=>{
  assert.equal(scheduleTarget({HUB_DEPLOYMENT_STAGE:'test'}),null);
  const db=new PGlite();
  try{
    await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.pay_user(bubble_id text primary key);insert into public.pay_user values('a');");
    for(const stage of ['test','production']){
      const target=scheduleTarget({BNI_HUB_APP:'1',HUB_DEPLOYMENT_STAGE:stage});
      await db.exec(readFileSync('supabase/hub_training_'+stage+'.sql','utf8'));
      await db.exec("insert into "+target.staff+"(pay_user_id) values ('a')");
      for(const role of ['anon','authenticated']){
        await db.exec('set role '+role);
        for(const table of [target.events,target.staff]){
          await assert.rejects(db.query('select * from '+table),/permission denied/);
          await assert.rejects(db.query('insert into '+table+' default values'),/permission denied/);
        }
        await db.exec('reset role');
      }
      await db.exec("set role service_role");
      await assert.rejects(db.exec("update "+target.staff+" set revoked_at=now()"),/permission denied/);
      await db.query("insert into "+target.events+"(id,revision,content,created_by,updated_by) values ('t1',1,$1,'a','a')",[event]);
      const change="update "+target.events+" set revision=2 where id='t1' and revision=1 returning id";
      assert.equal((await db.query(change)).rows.length,1);
      assert.equal((await db.query(change)).rows.length,0);
      await db.exec("update "+target.events+" set content=null,deleted_at=now(),revision=3 where id='t1'; reset role;");
    }
  }finally{await db.close();}
});
