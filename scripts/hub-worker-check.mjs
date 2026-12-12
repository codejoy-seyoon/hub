import assert from 'node:assert/strict';
import {blankEvent} from '../lib/training/calendar.ts';
import {randomBytes,createHmac,createECDH,randomUUID} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {readTarget} from './hub-targets.mjs';
import {payAuthIdentity} from '../lib/auth/pay-session.ts';

const {config}=readTarget('production');
const origin='https://hub.bnikorea.com';
const payUserId='fixture-member';
const user={...payAuthIdentity(payUserId),app_metadata:{pay_user_id:payUserId},user_metadata:{},aud:'authenticated'};
const seen=new Set();
let active=true;
let identityFailure=0;
// 모든 외부 요청은 이 함수 안에서 끝난다. 회원·Pay·Supabase와 통신하지 않는다.
let masterActive=false,staffActive=false,eventRow=null,postRow=null,draftRow=null;
const signingKey=createECDH('prime256v1'),receiverKey=createECDH('prime256v1');
signingKey.generateKeys();receiverKey.generateKeys();
const mockDelivery={push:0,sms:0,states:[]};
const dispatchToken=randomBytes(32).toString('hex');
const mockNotification=randomUUID();
const mockJobs=['push','sms'].map(channel=>({job:randomUUID(),attempt:1,channel,notification:mockNotification,
  title:'기기 시험',body:'모의 알림',device:randomUUID(),phone:'01000000000',subscription:{
    endpoint:'https://fcm.googleapis.com/fcm/send/fixture',expirationTime:null,keys:{
      auth:randomBytes(16).toString('base64url'),p256dh:receiverKey.getPublicKey().toString('base64url'),
    },
  }}));
async function simulate(request){
  const url=new URL(request.url);
  const path=url.pathname;
  seen.add(path);
  if(url.hostname==='fcm.googleapis.com'){
    assert.equal(path,'/fcm/send/fixture');
    assert.equal(request.headers.get('content-encoding'),'aes128gcm');
    assert.equal((await request.arrayBuffer()).byteLength,4096);
    mockDelivery.push++;
    return new Response(null,{status:201});
  }
  if(url.hostname==='api.solapi.com'){
    assert.equal(path,'/messages/v4/send-many/detail');
    assert.equal((await request.json()).messages[0].to,'01000000000');
    mockDelivery.sms++;
    return Response.json({groupInfo:{groupId:'fixture'}});
  }
  if(path==='/rest/v1/rpc/hub_claim')return Response.json(mockJobs);
  if(path==='/rest/v1/hub_delivery_jobs'&&request.method==='PATCH'){
    mockDelivery.states.push((await request.json()).state);
    return Response.json({id:url.searchParams.get('id').slice(3)});
  }
  if(url.hostname==='pay.bnikorea.com'){
    if(path==='/api/1.1/wf/hub_identity'&&identityFailure)return new Response(null,{status:identityFailure});
    if(path==='/api/1.1/wf/hub_login')return Response.json({status:'success',response:{
      token:'local-token-only-12345678',user_id:payUserId,expires:3600}});
    if(path==='/api/1.1/wf/hub_identity'&&request.headers.get('authorization')==='Bearer local-token-only-12345678')
      return Response.json({status:'success',response:{pay_user_id:payUserId,name:'모의회원'}});
  }else{
    if(request.method==='GET'&&path==='/rest/v1/pay_order'&&url.searchParams.get('user_id')==='eq.'+payUserId&&url.searchParams.get('is_delete')==='eq.아니오')
      return Response.json([{bubble_id:'payment-1',user_id:payUserId,is_delete:'아니오',title:'모의 가입비',amount_result:2000,
        form_membership_id:'test',status_payment:'결제 완료',success_at:'2026-12-12T03:00:00Z'},
        {bubble_id:'other-1',user_id:'other',is_delete:'아니오',title:'타인주문'}]);
    if(request.method==='GET'&&path==='/rest/v1/orders'&&request.headers.get('accept-profile')==='store'&&url.searchParams.get('user_id')==='eq.'+user.id)
      return Response.json([{order_no:'order-1',user_id:user.id,domain:'training',status:'paid',currency:'KRW',paid_amount:3000,
        created_at:'2026-12-10T03:00:00Z',order_items:[{product_name:'모의 교육',quantity:1}]},
        {order_no:'other-2',user_id:'other',title:'타인주문'}]);
    if(path==='/rest/v1/hub_training_staff'&&url.searchParams.get('pay_user_id')==='eq.'+payUserId)
      return Response.json(staffActive?[{pay_user_id:payUserId,revoked_at:null,is_master:masterActive}]:[]);
    if(path==='/rest/v1/hub_training_news'){
      if(request.method==='GET')return Response.json(postRow?.content?[postRow]:[]);
      const body=await request.json();
      postRow={revision:1,created_at:new Date().toISOString(),...postRow,...body};
      return Response.json(postRow);
    }
    if(path==='/rest/v1/hub_training_drafts'){
      if(request.method==='GET'){
        assert.equal(url.searchParams.get('owner_id'),'eq.'+payUserId);
        return Response.json(draftRow?.content?[draftRow]:[]);
      }
      const body=await request.json();
      draftRow={id:body.id??draftRow?.id,revision:body.revision,content:body.content};
      return Response.json([draftRow]);
    }
    if(path==='/rest/v1/hub_training_events'){
      if(request.method==='GET')return Response.json(eventRow?[eventRow]:[]);
      const body=await request.json();
      if(body.updated_by!==payUserId)return new Response(null,{status:403});
      if(request.method==='POST'&&eventRow)return Response.json({code:'23505'},{status:409});
      if(request.method==='PATCH'&&(url.searchParams.get('revision')!=='eq.'+eventRow.revision||
        url.searchParams.get('id')!=='eq.'+eventRow.id||eventRow.content===null))return Response.json([]);
      eventRow={id:body.id??eventRow.id,revision:body.revision,content:body.content};
      return Response.json([eventRow]);
    }
    if(path==='/rest/v1/enrollments'&&url.searchParams.get('status')==='eq.enrolled'&&request.headers.get('accept-profile')==='store'){
      const paid={domain:'training',status:'paid'};
      return Response.json([{id:'1',training_id:'t1',order_id:'one',orders:paid},{id:'2',training_id:'t1',order_id:'one',orders:paid},
        {id:'3',training_id:'t1',order_id:'two',orders:{domain:'training',status:'canceled'}},{id:'4',training_id:'t2',order_id:null}]);
    }
    if(path==='/rest/v1/pay_user')return Response.json([{bubble_id:payUserId}]);
    if(path==='/rest/v1/hub_accounts')return Response.json([{pay_user_id:payUserId,revoked_at:null}]);
    if(path==='/auth/v1/admin/users/'+user.id||path==='/auth/v1/user')return Response.json(user);
    if(path==='/auth/v1/admin/generate_link')return Response.json({...user,hashed_token:'fixture-hash',action_link:'',verification_type:'magiclink'});
    if(path==='/auth/v1/verify')return Response.json({user,access_token:'fixture.session.token',refresh_token:'fixture-token',
      token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600});
    if(path==='/rest/v1/rpc/hub_production_membership')return Response.json({payUserId,accountStatus:'active',membershipStatus:active?'active':'withdrawn',
      applicationStatus:'submitted',membershipPaymentStatus:'paid',executiveMember:false,revision:1});
    if(path==='/rest/v1/rpc/hub_notification_snapshot')return Response.json(new Date().toISOString());
    if(path==='/rest/v1/hub_notifications'&&url.searchParams.get('pay_user_id')==='eq.'+payUserId)
      return request.method==='HEAD'?new Response(null,{headers:{'content-range':'*/0'}}):Response.json([]);
    if(path==='/auth/v1/logout')return new Response(null,{status:204});
  }
  return new Response(null,{status:503});
}
const env={...config.vars,HUB_SESSION_KEY:randomBytes(32).toString('base64url'),HUB_SUPABASE_SECRET_KEY:'local-fake-only',
  HUB_DELIVERY_ENABLED:'1',HUB_DISPATCH_TOKEN:dispatchToken,HUB_PUSH_SUBJECT:'https://example.invalid',
  HUB_PUSH_PUBLIC_KEY:signingKey.getPublicKey().toString('base64url'),
  HUB_PUSH_PRIVATE_KEY:Buffer.from(signingKey.getPrivateKey().toString('hex').padStart(64,'0'),'hex').toString('base64url'),
  HUB_SMS_ENABLED:'1',HUB_SMS_KEY:'fixture',HUB_SMS_SECRET:'fixture',HUB_SMS_FROM:'0200000000'};
const worker=new Miniflare(convertV4MiniflareOptions({workers:[{
  name:'simulation',modules:true,compatibilityDate:config.compatibility_date,serviceBindings:{HUB:config.name},
  script:`export default {fetch(request,env){
    const headers=new Headers(request.headers);
    headers.set('origin','${origin}');headers.set('host','hub.bnikorea.com');
    const url=new URL(request.url);
    return env.HUB.fetch(new Request('${origin}'+url.pathname+url.search,{method:request.method,body:request.body,headers}));
  }}`
},{
  name:config.name,modules:true,scriptPath:'.wrangler/hub-production-dry/worker.js',
  compatibilityDate:config.compatibility_date,compatibilityFlags:config.compatibility_flags,
  bindings:env,ratelimits:{HUB_LOGIN_LIMIT:{namespace_id:config.ratelimits[0].namespace_id,simple:config.ratelimits[0].simple}},outboundService:simulate,
}]}));
const jar=new Map();
const persistent=new Set();
async function check(path,status,options={}){
  const response=await worker.dispatchFetch('http://localhost'+path,{
    redirect:'manual',...options,headers:{cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...options.headers},
  });
  const body=await response.text();
  if(path==='/api/auth/session'){
    assert.equal(body,'');
    assert.match(response.headers.get('cache-control')??'',/no-store/);
  }
  for(const cookie of response.headers.getSetCookie()){
    const pair=cookie.split(';')[0],split=pair.indexOf('='),key=pair.slice(0,split),value=pair.slice(split+1);
    if(value&&/; Max-Age=[1-9]/i.test(cookie)&&/; Secure/i.test(cookie)&&/; HttpOnly/i.test(cookie))persistent.add(key);
    else persistent.delete(key);
    if(value)jar.set(key,value);else jar.delete(key);
  }
  assert.equal(response.status,status,path+' 응답 '+response.status+' / 예상 '+status);
  return body;
}
try{
  await check('/api/notifications/dispatch',404,{method:'POST'});
  await check('/api/notifications/dispatch',200,{method:'POST',headers:{authorization:'Bearer '+dispatchToken}});
  assert.deepEqual(mockDelivery,{push:1,sms:1,states:['accepted','accepted']},'Workers 런타임에서 푸시와 문자의 전송 요청 및 접수 처리 확인');
  console.log('가상 발송처로 푸시 및 문자 접수 통과 · 실제 네트워크 연결 없음');
  for(const path of ['/member','/member?auth=trial']){
    const page=await check(path,200);
    assert.ok(page.includes('type="password"')&&page.includes('별도로 로그인')&&!page.includes('개발용 통합 로그인 시험'));
  }
  await check('/api/auth/pay/callback',404);
  await check('/api/auth/pay/start',404,{method:'POST'});
  for(const path of ['/api/notifications','/api/library'])await check(path,401);
  for(const path of ['/api/orders','/api/envcheck','/api/reservations/busy','/api/payments/confirm','/api/lookup'])await check(path,403);
  await check('/api/auth/pay/login',200,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:'fixture@example.invalid',password:'local-test-only'})});
  assert.ok(jar.has('__Host-bni-pay-session'));
  for(const key of jar.keys())if(!persistent.has(key))jar.delete(key);
  assert.ok(jar.has('__Host-bni-pay-session')&&[...jar.keys()].some(k=>k.startsWith('bni-hub-auth')));
  await check('/api/auth/session',204);
  identityFailure=503;
  await check('/api/auth/session',503);
  await check('/api/notifications',503);
  identityFailure=401;
  await check('/api/auth/session',401);
  await check('/api/notifications',401);
  identityFailure=0;
  await check('/api/auth/session',204);
  console.log('앱 재실행 로그인과 일시 오류 복구, 인증 거부 구분 통과');
  const home=await check('/',200);
  assert.ok(home.includes('모의회원')&&home.includes('별도 로그인')&&!home.includes(' · 개발용'),'Hub 로그인과 Pay 별도 로그인 안내');
  for(const path of ['/','/store','/event','/account/settings','/notifications','/training','/training/programs','/training/schedule',
    '/training/news','/guide','/install','/library','/orders','/challenge','/spaces','/spaces/208-field','/spaces/lounge','/reserve','/ebook']){
    const view=await check(path,200);
    assert.ok(view.includes('모의회원'),path+'에서 계정 유지');
    assert.equal(view.split('data-hub-nav="true"').length,2,path+' 공통 메뉴 한 줄');
    for(const label of ['BNI 코리아 Hub 홈','알림','내 주문','전체 메뉴 열기'])assert.ok(view.includes('aria-label="'+label+'"'),path+' '+label);
    if(path==='/orders'){
      assert.ok(view.includes('모의 가입비')&&view.includes('모의 교육')&&view.includes('5,000원'),'두 원장 결제액 합산');
      assert.ok(!view.includes('타인주문')&&!view.includes('other-2'),'타인의 주문을 응답에서 제외');
    }
    const header=view.match(/<header\b[^>]*data-hub-nav="true"[\s\S]*?<\/header>/)?.[0]??'';
    if(path==='/training'){
      const main=view.match(/<main id="training-main"[^>]*>([\s\S]*?)<\/main>/)?.[1]??'';
      assert.match(main,/<video\b[\s\S]*?href="\/training\/schedule"[^>]*>교육 일정 보기<\/a>/,'트레이닝 홈의 영상과 교육 일정 연결');
      assert.ok(!main.includes('id="services"')&&!main.includes('배움의 시작부터 실천까지')&&!main.includes('신청·주문 조회'),'메뉴와 겹치는 네 카드 제외');
      for(const text of ['Changing the Way','BNI 핵심 프로그램'])assert.ok(main.includes(text),'기존 홈 본문 '+text);
      assert.ok(!main.includes('3단계로 시작하세요')&&!main.includes('강좌 살펴보기'),'하단 3단계 섹션 제외');
      assert.ok(!view.includes('aria-label="트레이닝 메뉴"'),'기존 전용 네비바 제외');
    }
    if(path.startsWith('/training')){
      const tabs=header.match(/<nav\b[^>]*data-training-tabs[^>]*>[\s\S]*?<\/nav>/)?.[0]??'';
      for(const label of ['트레이닝 홈','교육 과정','교육 소식','교육 일정'])assert.ok(tabs.includes('>'+label+'</a>'),path+' 상단 '+label);
      assert.ok(tabs.split('<a ').some(link=>link.includes('aria-current="page"')&&link.includes('href="'+path+'"')),path+' 현재 항목');
      assert.ok(!view.includes('트레이닝 주문 내역')&&!view.includes('>트레이닝</h1>')&&!view.includes('트레이닝 메뉴 열기'),path+' 중복 제목 및 버튼 제거');
    }else assert.ok(!header.includes('data-training-tabs'),path+' 공통 상단 유지');
  }
  const calendar=await check('/training/schedule',200);
  assert.ok(calendar.includes('6월 2일 강좌 2개')&&calendar.includes('달력 보기')&&!calendar.includes('뉴스레터 발송'),'교육 달력에는 강좌만 노출');
  assert.match(calendar,/<a\b(?=[^>]*href="\/training\/trainers")[^>]*aria-label="담당 트레이너"[^>]*>[\s\S]*?<\/a>\s*<button[^>]*aria-label="강좌 검색"/,'담당 트레이너가 검색 바로 앞에 위치');
  assert.ok(!calendar.includes('교육 소식 확인')&&calendar.includes('href="/training/news"'),'교육 소식은 상단 메뉴에서만 연결');
  const trainers=await check('/training/trainers',200);
  assert.ok(trainers.includes('모의회원')&&trainers.includes('data-training-tabs')&&trainers.includes('<h1>담당 트레이너</h1>'),'담당 트레이너 소개와 공통 메뉴');
  const profile=trainers.match(/<article\b[^>]*>[\s\S]*?<\/article>/g)?.find(item=>item.includes('박서연'))??'';
  assert.ok(profile.includes('트레이너')&&profile.includes('href="/training/t2"')&&profile.includes('href="/training/t7"')&&!profile.includes('href="/training/t1"'),'한 담당자의 강좌만 모아서 상세로 연결');
  for(const expected of ['트레이닝 내용','교육 과정','교육 소식','달력 표시 단위','미니 달력','이전 달','다음 달','강좌 검색','목록으로 보기','class="dow-row"','class="ev c-red"','class="mobile-count ']){
    assert.ok(calendar.includes(expected),'교육 달력의 기존 일정 표시와 개편된 상단 유지 '+expected);
  }
  const filters=calendar.match(/<fieldset[^>]*>\s*<legend>교육 과정<\/legend>([\s\S]*?)<\/fieldset>/)?.[1]??'';
  assert.deepEqual([...filters.matchAll(/<label[^>]*>(.*?)<\/label>/gs)].map(m=>m[1].replace(/<[^>]+>/g,'').trim()),
    ['필수','기본','심화','리더','워크샵','포럼','특강','이달의 트레이닝'],'교육 과정 필터 순서');
  assert.ok(calendar.includes('aria-label="지역별 트레이닝 캘린더"'));
  for(const region of ['마포','영등포','서초','수원1']){
    assert.ok(calendar.includes('aria-label="'+region+' 트레이닝 캘린더"'),region+' 바로가기');
  }
  const mapo=await check('/training/schedule?region=mapo',200);
  assert.ok(mapo.includes('마포 챕터 미팅')&&!mapo.includes('서초 오리엔테이션'),'마포 캘린더는 해당 지역 강좌만 표시');
  const course=await check('/training/t1',200);
  const programs=async name=>{
    const html=await check('/training/programs'+(name?'?course='+encodeURIComponent(name):''),200);
    return html.match(/<main id="training-main"[^>]*>([\s\S]*?)<\/main>/)?.[1]??'';
  };
  const catalog=await programs();
  const controls=catalog.match(/aria-label="교육 과정 선택">([\s\S]*?)<\/div>/)?.[1]??'';
  assert.deepEqual([...controls.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map(m=>m[1].replace(/<[^>]+>/g,'').trim()),
    ['전체','이달의 트레이닝','특강','필수','기본','심화','리더','워크샵','포럼'],'교육 과정 상단 탭 순서');
  const cardLabels=html=>[...html.matchAll(/aria-label="([^"]+) 과정만 보기"/g)].map(m=>m[1]);
  const firstCourses=['특강','특강','필수','필수','기본','기본','기본'];
  assert.deepEqual(cardLabels(catalog).slice(0,7),firstCourses,'이달의 트레이닝 준비 중에도 특강, 필수, 기본 순으로 표시');
  assert.equal((catalog.match(/<h3>/g)??[]).length,15,'전체 교육을 한 번씩 표시');
  assert.equal((catalog.match(/data-tile="feature"/g)??[]).length,1,'첫 화면에 큰 이달의 트레이닝 한 칸');
  assert.equal((catalog.match(/data-tile="wide"/g)??[]).length,2,'특강은 가로로 넓게');
  assert.equal((catalog.match(/과정만 보기"/g)??[]).length,15,'사진마다 과정 선택 링크');
  assert.ok(catalog.includes('새 일정 준비 중')&&catalog.includes('href="/training/schedule"'),'지정 강의가 없으면 달력 안내');
  const required=await programs('필수');
  assert.ok(!required.includes('data-tile="feature"')&& !required.includes('data-tile="wide"'),'개별 과정 탭은 기본 크기 유지');
  assert.ok(required.includes('신규 멤버 교육')&&!required.includes('마포 챕터 미팅'),'선택한 과정만 표시');
  assert.ok((await programs('이달의 트레이닝')).includes('등록된 교육이 없습니다'),'빈 과정 안내');
  assert.ok(course.includes('마포 챕터 미팅')&&course.includes('모의회원')&&course.includes('data-hub-nav="true"'),'강좌 상세의 공통 메뉴 유지');
  const api='/api/training/schedule';
  const id='7a1141af-f193-4ee8-80c5-e788e8c43581';
  const draft={...blankEvent('2027-01-08'),title:'직원 강좌',who:'담당 강사',capacity:30,price:33000};
  const binding=createHmac('sha256',env.HUB_SESSION_KEY).update(JSON.stringify(['training','hub_training_staff',payUserId,user.id])).digest('hex');
  const write=(method,body,expected,value=binding)=>check(api,expected,{method,body:JSON.stringify(body),
    headers:{'content-type':'application/json','x-calendar-account':value}});
  const newsBinding=createHmac('sha256',env.HUB_SESSION_KEY).update(JSON.stringify(['post','hub_training_news',payUserId,user.id])).digest('hex');
  const post=(body,status)=>check('/api/training/news',status,{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json','x-news-account':newsBinding}});
  const memberPost={action:'create',cat:'자유',title:'연습 게시물',body:'내용',secret:false,pinned:false};
  await post({...memberPost,cat:'공지'},403);
  await post({...memberPost,author:'다른 이름'},400);
  await post({...memberPost,owner_id:'다른 계정'},400);
  await post({...memberPost,attachments:[]},400);
  await post({...memberPost,body:''},400);
  await post({...memberPost,rich:JSON.stringify({type:'html'})},400);
  const rich=JSON.stringify({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'내용',marks:[{type:'bold'}]}]}]});
  const resultPost=JSON.parse(await post({...memberPost,rich},201));
  assert.equal(resultPost.author,'모의회원');
  assert.equal(postRow.owner_id,payUserId);
  assert.ok(!('owner_id' in resultPost));
  assert.equal(resultPost.rich,rich);
  assert.ok((await check('/training/news',200)).includes('연습 게시물'));
  const moderate=action=>({action,id:postRow.id});
  await post(moderate('hide'),403);
  await post(moderate('delete'),403);
  await check(api+'?draft=1',403);
  assert.ok(!calendar.includes('class="add-event"')&&!calendar.includes('내 임시저장'),'일반 회원에게 직원 버튼 제외');
  await write('POST',{id,content:draft},403);
  const snapshot=JSON.parse(await check(api,200));
  assert.deepEqual(snapshot.counts,{t1:1},'강좌별 실제 신청만 중복 없이 집계');
  assert.ok(!JSON.stringify(snapshot).includes(payUserId));
  staffActive=true;
  const staffCalendar=await check('/training/schedule',200);
  const newsFilters=(await check('/training/news',200)).match(/aria-label="교육 소식 선택">([\s\S]*?)<\/div>/)?.[1]??'';
  assert.deepEqual([...newsFilters.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map(m=>m[1].replace(/<!--.*?-->/g,'')),
    ['전체','공지','이벤트','자유게시판','질문과 답변','감춘 글 0'],'직원 교육 소식 선택 순서와 감춘 글 개수');
  for(const label of ['담당 트레이너','일정등록','내 임시저장']){
    const start=staffCalendar.indexOf('aria-label="'+label+'"');
    const action=staffCalendar.slice(start,staffCalendar.indexOf('</span>',start));
    assert.ok(start>=0&&action.includes('<svg aria-hidden="true"')&&action.endsWith('</svg><span>'+label),label+' 아이콘과 화면 크기별 문구 확인');
  }
  const toolbarOrder=['담당 트레이너','일정등록','내 임시저장','강좌 검색','달력 표시 단위'].map(label=>staffCalendar.indexOf('aria-label="'+label+'"'));
  assert.ok(toolbarOrder.every((pos,index)=>pos>=0&&(!index||pos>toolbarOrder[index-1])),'내 임시저장 오른쪽에 검색과 보기 선택 배치');
  await post(moderate('hide'),200);
  staffActive=false;
  assert.ok((await check('/training/news',200)).includes('내 감춘 글'));
  await post(moderate('show'),403);
  await post(moderate('like'),403);
  const previousOwner=postRow.owner_id;
  postRow.owner_id='other-member';
  assert.ok(!(await check('/training/news',200)).includes('연습 게시물'));
  postRow.owner_id=previousOwner;
  staffActive=true;
  await post(moderate('show'),200);
  await post(moderate('delete'),200);
  await post({...memberPost,cat:'공지'},201);
  assert.equal(postRow.author,'모의회원','직원도 본인의 계정 이름으로 게시');
  await post({action:'comment',id:postRow.id,text:'테스트 댓글'},200);
  assert.equal(postRow.content.comments.at(-1).author,'모의회원');
  postRow.owner_id='other-staff';postRow.author='다른 직원';
  const targetComment=postRow.content.comments.at(-1);
  targetComment.ownerId='other-staff';targetComment.author='다른 직원';
  const changePost={action:'edit',id:postRow.id,title:'마스터 수정',body:'안내',edition:0,keep:[]};
  const commentAction=action=>({action,id:postRow.id,commentId:targetComment.id});
  await post({...changePost,master:true},400);
  await post(changePost,403);
  await post(moderate('hide'),403);
  await post(moderate('delete'),403);
  await post(commentAction('removeComment'),403);
  masterActive=true;
  await post({...changePost,keep:[crypto.randomUUID()]},400);
  await post(changePost,200);
  assert.equal(postRow.author,'다른 직원');
  assert.equal(postRow.owner_id,'other-staff');
  assert.equal(postRow.content.editedBy,'모의회원');
  await post(changePost,409);
  await post({...commentAction('editComment'),text:'수정 댓글',edition:0},200);
  await post(commentAction('hideComment'),200);
  await post(commentAction('showComment'),200);
  await post(commentAction('removeComment'),200);
  await post(moderate('hide'),200);
  await post(moderate('show'),200);
  await post(moderate('delete'),200);
  masterActive=false;
  await post({...memberPost,cat:'이벤트',secret:true,audience:'author',title:'작성자 한정 소식'},201);
  assert.equal(postRow.content.audience,'author');
  await post(moderate('hide'),200);
  await post(moderate('show'),200);
  assert.equal(postRow.content.audience,'author');
  staffActive=false;
  assert.ok((await check('/training/news',200)).includes('작성자 한정 소식'));
  postRow.owner_id='another-user';
  assert.ok(!(await check('/training/news',200)).includes('작성자 한정 소식'));
  await post(moderate('view'),403);
  await post({action:'comment',id:postRow.id,text:'내용'},403);
  staffActive=true;
  await post({...memberPost,cat:'공지',secret:true,title:'멤버십 한정 소식'},201);
  postRow.owner_id='other-staff';
  staffActive=false;
  assert.ok((await check('/training/news',200)).includes('멤버십 한정 소식'));
  active=false;
  assert.ok(!(await check('/training/news',200)).includes('멤버십 한정 소식'));
  await post(moderate('view'),403);
  active=true;staffActive=true;
  const draftHeaders={'content-type':'application/json','x-calendar-account':binding};
  const privatePath=api+'?draft=1';
  await check(privatePath,201,{method:'POST',headers:draftHeaders,body:JSON.stringify({id,content:{...draft,title:'비공개 초안'}})});
  assert.ok((await check(privatePath,200,{headers:draftHeaders})).includes('비공개 초안'));
  assert.ok(!(await check(api,200)).includes('비공개 초안'));
  assert.ok(!(await programs()).includes('비공개 초안'),'과정에 임시저장 노출 금지');
  await write('POST',{id,content:draft},409,'wrong');
  await write('POST',{id,content:{...draft,count:9}},400);
  await write('POST',{id,content:{...draft,url:'www.hub-bnikorea.com'},source:{id,revision:1}},201);
  assert.equal(eventRow.content.url,'https://www.hub-bnikorea.com');
  assert.equal(draftRow.content,null);
  await write('POST',{id,content:draft},409);
  assert.ok((await check('/training/schedule/'+id,200)).includes('직원 강좌'));
  assert.ok((await programs('기본')).includes('직원 강좌'),'직원이 게시한 일정도 과정에 포함');
  await write('PATCH',{id,revision:1,content:{...draft,title:'변경된 일정',course:'리더'}},200);
  assert.ok(!(await programs('기본')).includes('변경된 일정')&&(await programs('리더')).includes('변경된 일정'),'편집한 과정으로 이동');
  await write('DELETE',{id,revision:1},409);
  staffActive=false;
  await write('DELETE',{id,revision:2},403);
  await write('PATCH',{id,revision:2,content:draft},403);
  staffActive=true;
  await write('PATCH',{id,revision:2,content:{...draft,title:'이달의 강의 검증',course:'이달의 트레이닝',date:'2099-01-08',endDate:'2099-01-08'}},200);
  const promoted=await programs();
  assert.deepEqual(cardLabels(promoted).slice(0,8),['이달의 트레이닝',...firstCourses],'실제 대표 교육이 있어도 같은 순서로 표시');
  assert.match(promoted,/<article[^>]*data-tile="feature"[^>]*>.*?이달의 강의 검증.*?<\/article>/s);
  assert.ok(!promoted.includes('새 일정 준비 중')&&(promoted.match(/이달의 강의 검증/g)??[]).length===1,'이달의 강의는 한 번만 게시');
  await write('DELETE',{id,revision:3},200);
  assert.ok(!(await check(api,200)).includes('변경된 일정'));
  const removed=await programs();
  assert.ok(!removed.includes('이달의 강의 검증')&&removed.includes('새 일정 준비 중'),'삭제한 교육 제외 및 안내 복구');
  staffActive=false;
  const filtered=await check('/orders?service=training',200);
  assert.ok(filtered.includes('3,000원')&&!filtered.includes('5,000원'),'트레이닝 주문 필터');
  await check('/api/notifications',200);
  const page=await check('/library',200);
  assert.ok(page.includes('모의회원')&&page.includes('내가 공유한 자료'),'자료실에 로그인 유지');
  assert.ok(seen.has('/rest/v1/rpc/hub_production_membership'));
  assert.ok(!seen.has('/rest/v1/rpc/hub_current_membership'));
  active=false;
  await check('/api/library',403);
  await check('/api/auth/logout',200,{method:'POST'});
  await write('POST',{id,content:draft},401);
  assert.ok(!jar.has('__Host-bni-pay-session'));
  await check('/api/auth/session',401);
  await check('/api/library',401);
  console.log('운영 설정 모의 실행 통과 · 외부 연결 차단 · 로그인, 자료실, 자격 회수, 로그아웃, 결제 차단');
} finally {await worker.dispose();}
