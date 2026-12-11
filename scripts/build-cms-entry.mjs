import { readFile, writeFile, mkdir, copyFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
const base = resolve(import.meta.dirname, '..');
const dir = resolve(base, 'design/cms-entry');
const [markup, css, js, stats] = await Promise.all(['hero.html','hero.css','hero.js','stats-source.js'].map(f => readFile(resolve(dir,f),'utf8')));
const contract = await readFile(resolve(base,'lib/statistics/contract.mjs'),'utf8');
const browserContract = `(function(){${contract.replace(/^export /gm,'')}\nwindow.BNIStatistics={validateSnapshot,validateGlobalSnapshot,businessDisplay,snapshotStatus};})();`;
const sample = JSON.parse(await readFile(resolve(dir,'preview-stats.json'),'utf8'));
// Captured public values are ONLY fixtures for a local preview, never CMS fallbacks.
const fixture = `<div hidden id="bni-preview-source"><div class="bni-global-stats__item"><span class="bni-global-stats__value">${sample.global.chapters}</span><span class="bni-global-stats__label">챕터</span></div><div class="bni-global-stats__item"><span class="bni-global-stats__value">${sample.global.members}</span><span class="bni-global-stats__label">회원</span></div></div><script>var kchapterValue=${sample.korea.chapters};var kmembershipValue=${sample.korea.members};var kbusinessValue=${sample.korea.businessEok};</script>`;
// Local previews open the Hub being developed on this PC.
// Keep the intended domain in the CMS source for future publication.
const previewHubUrl = 'http://127.0.0.1:3011/';
const logo = await readFile(resolve(base,'public/brand/bni-logo-white.png'));
const content = markup.replace('http://127.0.0.1:3011/brand/bni-logo-white.png',`data:image/png;base64,${logo.toString('base64')}`);
// CMS builds only need source code; preparing a Worker image upload is a separate local step.
if (process.argv.includes('--prepare-worker-assets')) {
  const assetDir = resolve(base,'workers/bni-statistics/public/entry-assets');
  await mkdir(assetDir,{recursive:true});
  for (const file of ['bni-back-panorama-context-v4.png','entrepreneur-generated-v1.png','collaboration-generated-v1.png']) {
    await copyFile(resolve(dir,'assets',file),resolve(assetDir,file));
  }
}
const productionContent = content.replaceAll('./assets/','https://stats.bnikorea.com/entry-assets/');
const hasLocalAssets = await Promise.all(['bni-back-panorama-context-v4.png','entrepreneur-generated-v1.png','collaboration-generated-v1.png'].map(file => access(resolve(dir,'assets',file)).then(()=>true,()=>false)));
const previewAssets = hasLocalAssets.every(Boolean) ? '/cms-entry/assets/' : 'https://stats.bnikorea.com/entry-assets/';
const preview = content.replaceAll('./assets/',previewAssets)
  .replaceAll('https://hub.bnikorea.com/',previewHubUrl);
const document = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>BNI 코리아 — BNI Hub</title><style>html{scroll-behavior:auto;background:#fff}body{margin:0}a{-webkit-tap-highlight-color:transparent}${css}</style></head><body data-statistics-mode="live">${preview}<script>${browserContract}\n${js}\n${stats}</script></body></html>`;
await writeFile(resolve(base,'design/cms-frontdoor-preview.html'),document);
await writeFile(resolve(dir,'preview.html'),document);
const testControls = `<aside style="position:fixed;right:10px;top:10px;z-index:9999;background:#fff;border:1px solid #ddd;padding:10px;font:13px Arial"><div>연동 검증용 가상 데이터</div><button id="stats-check-update">테스트값 변경</button><button id="stats-check-missing">원본 결측</button><button id="stats-check-restore">원래값 복원</button><output id="stats-check-status">기존 표시값</output></aside><script>
document.getElementById('stats-check-update').onclick=function(){window.kchapterValue=101;window.kmembershipValue=3412;window.kbusinessValue=9999;document.querySelector('#bni-preview-source .bni-global-stats__value').textContent='11001';document.querySelectorAll('#bni-preview-source .bni-global-stats__value')[1].textContent='300K';document.getElementById('stats-check-status').textContent='101 / 3,412 / 9,999억 / 11,001 / 300,000';};
document.getElementById('stats-check-missing').onclick=function(){window.kmembershipValue=undefined;document.getElementById('stats-check-status').textContent='멤버 원본 결측';};
document.getElementById('stats-check-restore').onclick=function(){location.reload();};
</script>`;
await writeFile(resolve(dir,'stats-bridge-check.html'),document.replace('<body data-statistics-mode="live">','<body data-statistics-mode="preview-snapshot">'+fixture).replace('data-statistics-url="https://stats.bnikorea.com/v1/korea"','data-preview="true" data-statistics-url=""').replace('data-global-statistics-url="https://stats.bnikorea.com/v1/global"','data-global-statistics-url=""').replace('</body>',testControls+'</body>'));
// Integration bundle is deliberately not published; the BNI Hub destination needs launch verification.
const cmsBundle = `<!-- 한국 통계는 기존 검증 결과를 Cloudflare에도 전달하고 글로벌은 기존 공개 CMS에서 읽는다. 한국 위젯 1721110과 기존 갱신 경로는 보존하며 새 디자인은 별도 위젯에 추가한다. CMS 새 디자인 발행은 별도 단계다. -->\n<style>\n${css}\n</style>\n${productionContent}\n<script>\n${browserContract}\n${js}\n${stats}\n</script>\n`;
if (/data-count="\d|var kchapterValue\s*=|var kmembershipValue\s*=|preview-stats/.test(cmsBundle)) throw new Error('CMS bundle contains preview statistics');
await writeFile(resolve(dir,'cms-content.html'),cmsBundle);
console.log('CMS 대문 미리보기와 검토용 삽입 코드 생성 완료');
