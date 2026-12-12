import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {canWrite,readable,present,actions} from '../lib/training/news.ts';
import {registrationState,closedMessage,outline,relatedLink,attachments,imageMime,blankEvent,calendarLabel,eventFields,commands,mergeEvents,onDate,scheduleTarget} from '../lib/training/calendar.ts';

const event={...blankEvent('2027-01-08'),title:'신규 멤버 교육',price:33000,capacity:30,who:'김강사',start:'19:00',end:'21:00'};
test('일정 한 줄, 무료·종일과 집계 불가 구분',()=>{
  assert.equal(calendarLabel(event,7),'[19:00] 신규 멤버 교육_김강사_33,000원_7/30');
  assert.match(calendarLabel({...event,allDay:true,price:0},null),/^\[종일\].+무료_–\/30$/);
});
test('잘못된 날짜, 시간, 링크, 가격·정원과 외부 권한 입력 거부',()=>{
  assert.equal(eventFields.safeParse(event).success,true);
  for(const bad of [{date:'2027-02-29'},{end:'19:00'},{start:'24:01'},{title:'  '},{capacity:-1},{price:-1},{url:'javascript:alert(0)'},{url:'https://one@example.com'},{admin:true},{count:77}]){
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
    await db.exec("create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);");
    await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.pay_user(bubble_id text primary key);insert into public.pay_user values('a');");
    for(const stage of ['test','production']){
      const target=scheduleTarget({BNI_HUB_APP:'1',HUB_DEPLOYMENT_STAGE:stage});
      await db.exec(readFileSync('supabase/hub_training_'+stage+'.sql','utf8'));
      await db.exec(readFileSync('supabase/hub_training_content_'+stage+'.sql','utf8'));
      await db.exec(readFileSync('supabase/hub_training_master_'+stage+'.sql','utf8'));
      assert.equal((await db.query('select public from storage.buckets where id=$1',[target.bucket])).rows[0].public,false);
      await db.exec("insert into "+target.staff+"(pay_user_id) values ('a')");
      assert.equal((await db.query("select is_master from "+target.staff)).rows[0].is_master,false);
      await db.exec("update "+target.staff+" set is_master=true; insert into public.pay_user values ('b') on conflict do nothing");
      await assert.rejects(db.exec("insert into "+target.staff+"(pay_user_id,is_master) values ('b',true)"),/unique/);
      for(const role of ['anon','authenticated']){
        await db.exec('set role '+role);
        for(const table of [target.events,target.staff,target.news,target.drafts]){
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
test('주소 보완, 양식 순서, 파일 종류와 서식 보존',()=>{
  assert.equal(relatedLink.parse('  www.hub-bnikorea.com  '),'https://www.hub-bnikorea.com');
  assert.equal(relatedLink.parse('hub.bnikorea.com/path?q=링크'),'https://hub.bnikorea.com/path?q=링크');
  for(const bad of ['data:text/html,a','https://','abc','ab @xyz.kr','javascript:alert(document.domain)'])assert.equal(relatedLink.safeParse(bad).success,false);
  assert.equal(relatedLink.parse('http://bnikorea.com'),'http://bnikorea.com');
  assert.deepEqual(outline,['[1] 교육 대상','[2] 교육 내용','[3] 교육 점수','[4] 신청 마감','[5] 준비 사항','[6] 교육 장소 찾아오는 길','[7] 문의처']);
  assert.equal(imageMime(Uint8Array.of(137,80,78,71,13,10,26,10)),'image/png');
  assert.equal(imageMime(new TextEncoder().encode('<html>')) ,null);
  const attach={id:crypto.randomUUID(),name:'교육.pdf',image:null,size:12000000};
  assert.equal(attachments.safeParse([attach,{...attach,id:crypto.randomUUID()}]).success,false);
  const content=[{type:'paragraph',content:[{type:'text',text:'제목',marks:[{type:'bold'}]}]}];
  const rich=JSON.stringify({type:'doc',content});
  assert.equal(eventFields.parse({...event,rich}).rich,rich);
  assert.equal(eventFields.safeParse({...event,rich:rich.replace('bold','script')}).success,false);
});
test('정원 30명 마감, 35명 재개, 정원 0 수동 마감과 집계 실패',()=>{
  const now=Date.parse('2027-01-01');
  for(const [capacity,count,expected] of [[30,29,'open'],[30,30,'full'],[30,31,'full'],[35,30,'open'],[0,0,'full'],[0,null,'full'],[null,0,'pending'],[2,null,'pending']])
    assert.equal(registrationState({...event,capacity},count,now),expected);
  assert.equal(closedMessage,'해당 과정의 신청이 마감되었습니다.');
});
test('교육 소식 일반 글과 관리자 공지·감추기·복구·삭제 권한 및 비밀글 격리',()=>{
  const staff={id:'s',staff:true},member={id:'m',staff:false,member:true};
  const row={owner_id:'m',created_at:new Date().toISOString(),category:'자유',content:{title:'질문',hidden:false,comments:[],likes:[]}};
  for(const action of ['hide','show','pin','unpin','delete']){
    assert.ok(canWrite({action},staff,row));assert.ok(!canWrite({action},member,row));
  }
  for(const cat of ['공지','이벤트','자유','Q&A']){
    const action={action:'create',title:'제목',body:'본문',cat,secret:false,pinned:false};
    assert.ok(canWrite(action,staff));assert.equal(canWrite(action,member),['자유','Q&A'].includes(cat));
    assert.ok(!canWrite({...action,pinned:true},member));assert.ok(!actions.safeParse({...action,staff:true}).success);
  }
  assert.ok(readable({...row,secret:true},member));
  assert.ok(readable({...row,secret:true},{...member,id:'other'}));
  assert.ok(!readable({...row,secret:true},{...member,member:false}));
  assert.ok(!readable({...row,category:'공지',secret:true},null));
  row.content.hidden=true;
  assert.ok(readable(row,staff));assert.ok(present(row,member,'no').readOnly);assert.equal(present(row,null,''),null);
  assert.equal(present(row,{...member,id:'other'},''),null);
});
test('한국 시간 마감 직전과 정각, 정원 증가와 기한 연장',()=>{
  const timed={...event,deadline:'2027-01-08T15:00'};
  assert.equal(registrationState(timed,2,Date.parse('2027-01-08T05:59:59Z')),'open');
  const now=Date.parse('2027-01-08T06:00:00Z');
  assert.equal(registrationState({...timed,capacity:100},2,now),'full');
  assert.equal(registrationState({...timed,deadline:'2027-01-08T15:01'},2,now),'open');
  assert.equal(registrationState({...timed,deadline:undefined},30,now),'full');
  assert.equal(registrationState({...timed,deadline:undefined},29,now),'open');
  assert.equal(eventFields.safeParse({...timed,deadline:'2027-02-30T01:00'}).success,false);
});
test('교육 소식 첨부와 본문은 같은 사람만 볼 수 있고 글쓴이 계정 번호는 숨긴다',()=>{
  const author={id:'a',name:'작성자',staff:false,member:true},member={...author,id:'b'},admin={...member,staff:true};
  const file={id:crypto.randomUUID(),name:'교육.pdf',size:200,image:null};
  const row={id:crypto.randomUUID(),owner_id:'a',author:author.name,category:'자유',secret:true,created_at:new Date().toISOString(),
    content:{title:'제목',body:'내용',attachments:[file],likes:[],comments:[],hidden:false}};
  assert.equal(present(row,null,''),null);
  assert.equal(present(row,member,'').attachments[0].id,file.id);
  assert.equal(present(row,{...member,member:false},''),null);
  const post=present(row,author,'');
  assert.equal(post.attachments[0].id,file.id);
  assert.equal(post.author,author.name);
  assert.equal('owner_id' in post,false);
  row.content.hidden=true;
  assert.equal(present(row,author,'').attachments[0].id,file.id);
  assert.equal(present(row,member,''),null);
  assert.ok(present(row,admin,''));
  row.content=null;
  assert.equal(present(row,admin,''),null);
});
test('비밀글은 멤버십 회원, 감춘 글은 본인과 관리자만 열람하며 복원 후에도 비밀을 유지한다',()=>{
  const owner={id:'a',member:true,staff:false},member={...owner,id:'b'},staff={...owner,id:'staff',staff:true,member:false};
  const row={owner_id:'a',category:'공지',secret:true,staff:false,created_at:new Date().toISOString(),
    content:{title:'제목',body:'내용',likes:[],comments:[{id:'c',ownerId:'a',hidden:true,text:'감춘 댓글'}],hidden:false}};
  assert.equal(present(row,null,''),null);
  assert.equal(present(row,{...member,member:false},''),null);
  assert.equal(present(row,member,'').comments.length,0);
  assert.equal(present(row,owner,'').comments.length,1);
  assert.equal(present(row,owner,'').comments[0].canEdit,false);
  row.content.hidden=true;
  assert.equal(present(row,member,''),null);
  assert.equal(present(row,owner,'').canEdit,false);
  assert.equal(present(row,owner,'').readOnly,true);
  for(const action of ['comment','like','edit','delete','show','pin'])assert.ok(!canWrite({action},owner,row));
  assert.ok(canWrite({action:'view'},owner,row));
  assert.ok(canWrite({action:'show'},staff,row));
  row.content.hidden=false;
  assert.ok(present(row,member,''));
  assert.equal(present(row,null,''),null);
});
test('네 구분의 작성자 전용 글은 다른 멤버의 목록, 첨부, 댓글과 직접 조회에서 제외한다',()=>{
  const owner={id:'me',name:'동명',member:true,staff:false};
  const other={...owner,id:'other'};
  const staff={...other,staff:true};
  const attachment={id:crypto.randomUUID(),name:'첨부.pdf',size:100,image:null};
  for(const cat of ['공지','이벤트','자유','Q&A']){
    const create={action:'create',cat,title:'글',body:'내용',pinned:false,secret:true,audience:'author'};
    assert.equal(actions.safeParse(create).success,true);
    assert.equal(canWrite(create,staff),true);
    assert.equal(canWrite(create,owner),cat==='자유'||cat==='Q&A');
    assert.equal(canWrite({...create,secret:false},staff),false);
    const row={id:crypto.randomUUID(),category:cat,secret:true,staff:cat==='공지'||cat==='이벤트',owner_id:owner.id,author:owner.name,
      created_at:new Date().toISOString(),content:{title:'글',body:'내용',audience:'author',comments:[],likes:[],attachments:[attachment],hidden:false}};
    assert.equal(present(row,null,''),null);
    assert.equal(present(row,other,''),null);
    assert.equal(present(row,owner,'').attachments[0].name,'첨부.pdf');
    assert.equal(present(row,staff,'').authorOnly,true);
    for(const action of ['comment','like','edit','view'])assert.equal(canWrite({action},other,row),false);
    row.content.hidden=true;
    assert.equal(present(row,owner,'').readOnly,true);
    row.content.hidden=false;
    assert.equal(readable(row,other),false);
    row.content.audience='members';
    assert.equal(readable(row,other),true);
    assert.equal(readable(row,null),false);
  }
});
test('마스터만 다른 직원의 글과 댓글을 관리하고 글쓴이 표기를 보호한다',()=>{
  const staff={staff:true,id:'staff'},master={...staff,master:true,id:'master'},other={...staff,id:'other'};
  const comment={ownerId:'staff',id:crypto.randomUUID(),staff:true,text:'공지 보충',hidden:true};
  const row={owner_id:'staff',category:'공지',author:'직원',created_at:new Date().toISOString(),staff:true,
    content:{title:'안내',hidden:false,comments:[comment],likes:[]}};
  for(const action of ['edit','hide','show','pin','unpin','delete','editComment','removeComment','hideComment','showComment']){
    const cmd={action,...(action.includes('Comment')?{commentId:comment.id}:{})};
    assert.ok(canWrite(cmd,master,row));
    assert.ok(canWrite(cmd,staff,row));
    assert.ok(!canWrite(cmd,other,row));
    assert.ok(!canWrite(cmd,{...master,staff:false},row));
  }
  assert.equal(present(row,{id:'m',staff:false},'').comments.length,0);
  assert.equal(present(row,master,'').comments[0].ownerId,undefined);
  assert.equal(present(row,other,'').canManage,false);
  assert.equal(present(row,master,'').canEdit,true);
  assert.equal(present(row,master,'').author,'직원');
});
test('모의 승인 직전 한 자리 선점과 정원 증가·실패 처리',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema store;create table store.orders(id uuid primary key,domain text,status text,total_amount bigint,fulfillment jsonb);
      create table store.enrollments(order_id uuid,training_id text,status text);
      create table public.hub_training_events(id text primary key,content jsonb,deleted_at timestamptz);
      insert into public.hub_training_events values('x','{"capacity":1,"price":33000,"endDate":"2099-01-01","allDay":true}',null);`);
    await db.exec(readFileSync('supabase/hub_training_seat_production.sql','utf8'));
    const ids=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()];
    for(const id of ids)await db.query(`insert into store.orders values($1,'training','pending_payment',33000,'{"trainingId":"x"}')`,[id]);
    const claim=async(i)=>(await db.query('select public.hub_claim_training_seat($1) as result',[ids[i]])).rows[0].result;
    await db.exec(`update public.hub_training_events set content=content||'{"deadline":"2020-01-01T10:30"}'::jsonb`);
    assert.equal(await claim(0),'full');
    await db.exec("update public.hub_training_events set content=content-'deadline'");
    assert.deepEqual(await Promise.all([claim(0),claim(1)]),['ok','full']);
    assert.equal(await claim(0),'unavailable');
    await db.query("update store.orders set status='paid' where id=$1",[ids[0]]);
    assert.equal(await claim(1),'full');
    await db.exec(`update public.hub_training_events set content=content||'{"capacity":2}'::jsonb`);
    assert.equal(await claim(1),'ok');
    await db.query("update store.orders set status='payment_failed' where id=$1",[ids[1]]);
    assert.equal(await claim(2),'ok');
    await db.exec("set role authenticated");
    await assert.rejects(claim(1),/permission denied/);
  }finally{await db.close();}
});
