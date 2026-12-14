import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.HUB_TEST_URL||'http://127.0.0.1:3011';
await mkdir('test-results/notifications',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.addInitScript(()=>Object.defineProperty(navigator,'install',{value:undefined,configurable:true}));
 const page=await context.newPage();
 await page.goto(`${base}/notifications/preview`);
 await expect(page.getByRole('list',{name:'알림 목록'}).locator('li')).toHaveCount(5);
 await page.screenshot({path:'test-results/notifications/desktop.png',fullPage:true,animations:'disabled'});
 await page.getByRole('button',{name:'읽지 않음',exact:true}).click();
 await expect(page.getByRole('list',{name:'알림 목록'}).locator('li')).toHaveCount(3);
 await page.getByRole('list',{name:'알림 목록'}).getByRole('button').first().click();
 await expect(page.getByRole('dialog')).toBeVisible();
 await page.getByRole('button',{name:'알림 닫기',exact:true}).click();
 await expect(page.getByRole('list',{name:'알림 목록'}).locator('li')).toHaveCount(2);
 await page.getByRole('button',{name:'모두 읽음',exact:true}).click();
 await expect(page.getByText('새로운 알림을 모두 확인했어요.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'전체',exact:true}).click();
 await page.getByLabel('서비스',{exact:true}).selectOption('library');
 await expect(page.getByRole('list',{name:'알림 목록'}).locator('li')).toHaveCount(1);
 await page.getByLabel('서비스',{exact:true}).selectOption('');
 for(const width of [375,320]){
   await page.setViewportSize({width,height:812});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.screenshot({path:`test-results/notifications/mobile-${width}.png`,fullPage:true,animations:'disabled'});
 }
 // Guest requests cannot retrieve rows or write with a forged cross-site origin.
 const guest=await context.request.get(`${base}/api/notifications`);
 assert.equal(guest.status(),401);assert.match(guest.headers()['cache-control'],/no-store/);
 assert.equal((await context.request.patch(`${base}/api/notifications`,{headers:{Origin:'https://evil.example'},data:{before:new Date().toISOString()}})).status(),403);
 await page.goto(`${base}/notifications`);
 await expect(page.getByText('로그인하고 내 소식을 확인하세요.')).toBeVisible();
 // Menu click calls the native prompt contract without visiting an instruction page.
 await page.getByRole('button',{name:'전체 메뉴 열기'}).click();
 await page.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.promptCalled=true;};e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e);});
 await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('link',{name:'BNI Hub 설치하기'}).click();
 assert.equal(page.url(),`${base}/notifications`);
 assert.equal(await page.evaluate(()=>window.promptCalled),true);
 await expect(page.getByRole('dialog')).toContainText('나중에 설치해도 괜찮아요.');
 await page.getByRole('button',{name:'설치 안내 닫기'}).click();
 // Accepted means requested; only appinstalled/display-mode means installed.
 await page.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{};e.userChoice=Promise.resolve({outcome:'accepted'});window.dispatchEvent(e);});
 await page.getByRole('button',{name:'전체 메뉴 열기'}).click();
 await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('link',{name:'BNI Hub 설치하기'}).click();
 await expect(page.getByRole('dialog')).toContainText('설치를 요청했어요.');
 await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await context.close();
 const native=await browser.newContext();
 await native.addInitScript(()=>Object.defineProperty(navigator,'install',{configurable:true,value:async()=>{window.nativeInstallCalls=(window.nativeInstallCalls||0)+1;throw new DOMException('cancelled','AbortError');}}));
 const nativePage=await native.newPage();await nativePage.goto(`${base}/install`);
 await nativePage.getByRole('link',{name:'BNI Hub 설치하기',exact:true}).click();
 assert.equal(await nativePage.evaluate(()=>window.nativeInstallCalls),1);
 await expect(nativePage.getByRole('dialog')).toContainText('나중에 설치해도 괜찮아요.');
 await nativePage.evaluate(()=>Object.defineProperty(navigator,'install',{configurable:true,value:async()=>({})}));
 await nativePage.getByRole('button',{name:'설치 다시 시도'}).click();
 await expect(nativePage.getByText('BNI Hub가 설치되어 있어요.')).toBeVisible();
 await expect(nativePage.getByRole('dialog')).toHaveCount(0);
 await native.close();
 const embedded=await browser.newContext({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/150.0 Safari/537.36'});
 await embedded.addInitScript(()=>{
   Object.defineProperty(navigator,'install',{value:undefined,configurable:true});
   window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();e.stopImmediatePropagation();});
 });
 const fallback=await embedded.newPage();await fallback.goto(`${base}/install`);
 await fallback.getByRole('link',{name:'BNI Hub 설치하기',exact:true}).click();
 await expect(fallback.getByRole('link',{name:'설치할 브라우저 열기'})).toHaveAttribute('href',`microsoft-edge:${base}/install`);
 await expect(fallback.getByRole('dialog')).not.toContainText('브라우저 메뉴에서');
 await fallback.screenshot({path:'test-results/notifications/install-button-fallback.png'});
 await embedded.close();
 const ios=await browser.newContext({viewport:{width:375,height:812},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'});
 await ios.addInitScript(()=>{
   Object.defineProperty(navigator,'install',{value:undefined,configurable:true});
   window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();e.stopImmediatePropagation();});
 });
 const phone=await ios.newPage();await phone.goto(`${base}/install`);
 await phone.getByRole('link',{name:'BNI Hub 설치하기',exact:true}).click();
 await expect(phone.getByRole('dialog')).toContainText('홈 화면에 추가');
 await expect(phone.getByRole('dialog')).not.toContainText('Android');
 await phone.screenshot({path:'test-results/notifications/ios-install.png',fullPage:true,animations:'disabled'});
 await phone.keyboard.press('Escape');await expect(phone.getByRole('dialog')).toHaveCount(0);
 await ios.close();
 console.log('통과: 알림 목록·분류·상세·읽음·모두 읽음·320/375/1440 화면·비로그인 차단·CSRF·구형/신형 설치 API·설치 완료 구분·미지원 창 브라우저 열기 버튼·아이폰 아이콘 안내');
}finally{await browser.close();}
