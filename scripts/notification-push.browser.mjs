// 기기의 실제 권한, 푸시 서비스, 회원 데이터에 접근하지 않는 로컬 화면 검사.
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const base=process.env.HUB_TEST_URL||'http://127.0.0.1:3011';
assert.equal(new URL(base).hostname,'127.0.0.1');
const browser=await chromium.launch({channel:'chrome',headless:true});
const android='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/138.0.0.0 Mobile Safari/537.36';
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
await mkdir('test-results/notifications',{recursive:true});
async function check(name,userAgent,width,{installed=false,permission='default',support=true}={}){
  const context=await browser.newContext({userAgent,viewport:{width,height:880}});
  try{
    let registered=name==='registered';
    const endpointHash=createHash('sha256').update('https://example.invalid/mock').digest('hex');
    const writes=[];
    await context.route('**/api/notifications**',route=>{
      const req=route.request(),path=new URL(req.url()).pathname;
      if(path==='/api/notifications/push'){
        if(req.method()!=='GET'){writes.push(req.method());registered=req.method()==='POST';}
        return route.fulfill({json:{configured:true,publicKey:'B'+'A'.repeat(86),endpointHash:registered?endpointHash:null,canSend:false,staff:false}});
      }
      if(path==='/api/notifications'&&req.method()==='GET')
        return route.fulfill({json:{items:[],unreadCount:0,snapshotAt:new Date().toISOString()}});
      return route.abort();
    });
    await context.addInitScript(({installed,permission,support,registered})=>{
      Object.defineProperty(navigator,'standalone',{value:installed});
      window.prompts=0;
      Object.defineProperty(Notification,'permission',{get:()=>permission});
      Notification.requestPermission=async()=>{window.prompts++;return permission='granted';};
      window.allowSite=()=>{permission='granted';window.dispatchEvent(new Event('focus'));};
      const sub={endpoint:'https://example.invalid/mock',unsubscribe:async()=>{registered=false;return true;}};
      PushManager.prototype.getSubscription=async()=>registered?sub:null;
      PushManager.prototype.subscribe=async()=>{registered=true;return sub;};
      if(!support)Object.defineProperty(window,'PushManager',{value:undefined});
    },{installed,permission,support,registered});
    const page=await context.newPage();
    await page.goto(base+'/notifications');
    const card=page.getByRole('region',{name:'푸시 알림 설정'});
    const enable=card.getByRole('button',{name:'푸시 알림 받기',exact:true});
    await expect(card).toBeVisible({timeout:12000});
    await expect(page.getByRole('main').getByRole('link',{name:/설치하기/})).toHaveCount(0);
    await expect(page.getByRole('list',{name:'알림 목록'})).toHaveCount(1);
    assert.equal(await page.evaluate(()=>window.prompts),0);
    if(name==='registered'){
      await expect(card.getByRole('button',{name:'알림 끄기'})).toBeVisible();
      await expect(enable).toHaveCount(0);
    }else if(name==='ios-web'){
      await card.getByRole('button',{name:'홈 화면에 추가하고 알림 받기'}).click();
      await expect(page.getByRole('dialog')).toContainText('푸시 알림 받기');
      await expect(page.getByRole('dialog')).toContainText('공유');
    }else if(name==='android-in-app'){
      await expect(card.getByRole('link',{name:/Chrome에서 열기/})).toHaveAttribute('href',/^intent:.*\/notifications#/);
    }else if(name==='ios-in-app'){
      await expect(card.getByRole('button',{name:'Safari에서 열 링크 복사'})).toBeVisible();
    }else if(name==='denied'){
      await card.getByRole('button',{name:'알림 허용 방법'}).click();
      await expect(card).toContainText('사이트 설정');
      await page.evaluate(()=>window.allowSite());
      await expect(enable).toBeEnabled();
    }else if(name==='unsupported'){
      await expect(card).toContainText('다른 브라우저');
      await expect(enable).toHaveCount(0);
    }else{
      await expect(enable).toBeEnabled();
      await expect(card).toContainText(name==='pc'?'PC':installed?'아이폰':'안드로이드');
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.screenshot({path:'test-results/notifications/push-'+name+'.png',animations:'disabled'});
    if(['android','ios-app','pc','denied'].includes(name)){
      await enable.click();
      await expect(card.getByRole('button',{name:'알림 끄기'})).toBeVisible().catch(async error=>{
        console.log(name,writes,await card.innerText(),await page.evaluate(()=>[window.prompts,Notification.permission]));
        throw error;
      });
      assert.equal(registered,true);
      assert.equal(await page.evaluate(()=>window.prompts),name==='denied'?0:1);
      await card.getByRole('button',{name:'알림 끄기'}).click();
      await expect(enable).toBeEnabled();
      assert.deepEqual(writes,['POST','DELETE']);
    }else{
      assert.equal(await page.evaluate(()=>window.prompts),0);
      assert.deepEqual(writes,[]);
    }
    console.log(name,width,'통과');
  }finally{await context.close();}
}
try{
  await check('android',android,360);
  await check('ios-web',iphone,320,{support:false});
  await check('ios-app',iphone,375,{installed:true});
  await check('pc',undefined,1440);
  await check('denied',undefined,820,{permission:'denied'});
  await check('android-in-app',android+' KAKAOTALK',360,{support:false});
  await check('ios-in-app',iphone+' KAKAOTALK',390,{support:false});
  await check('unsupported',undefined,768,{support:false});
  await check('registered',android,360,{permission:'granted'});
}finally{await browser.close();}
