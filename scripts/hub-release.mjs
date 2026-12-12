// 운영 네트워크나 도메인을 변경하지 않는다. 이 파일에는 배포 기능이 없다.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {readTarget} from './hub-targets.mjs';

if(process.argv.length!==2)throw new Error('검증 전용입니다. 추가 인수를 받지 않습니다.');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const root=git('rev-parse','HEAD');
const status=()=>git('status','--porcelain','--untracked-files=no');
const dirty=!!status();
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
const prod=readTarget('production');
readTarget('test');
const tests=['hub-sso','pay-auth','pay-session-bridge','notifications','notification-delivery','hub-pwa','hub-policy','hub-library','library-model','library-sharing','hub-targets','order-history','training-calendar','training-staff'];
run('--experimental-transform-types','--test',...tests.map(t=>'scripts/'+t+'.test.mjs'));
run('node_modules/typescript/bin/tsc','--noEmit','--incremental','false');
run('scripts/hub-cloudflare.mjs','build');
const out='.wrangler/hub-production-dry';
run('node_modules/wrangler/bin/wrangler.js','deploy','--dry-run','--config',prod.file,'--outdir',out);
run('--experimental-transform-types','scripts/hub-worker-check.mjs');

assert.equal(git('rev-parse','HEAD'),root,'검증 도중 Git 버전 변경');
const sha256=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const contents=createHash('sha256');
function digestTree(dir,prefix=''){
  for(const item of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
    const path=join(dir,item.name);
    if(item.isDirectory())digestTree(path,prefix+item.name+'/');
    else if(item.isFile())contents.update(prefix+item.name+'\0'+sha256(path)+'\n');
  }
}
digestTree('.open-next/assets');
const report={commit:root,trackedClean:!dirty&&!status(),checkedAt:new Date().toISOString(),published:false,
  target:prod.config.name,configSHA256:sha256(prod.file),workerSHA256:sha256(join(out,'worker.js')),assetsSHA256:contents.digest('hex')};
writeFileSync('.wrangler/hub-verification.json',JSON.stringify(report,null,2)+'\n');
console.log('운영 설정 모의 검증 완료 · 게시 없음 · '+root);
if(!report.trackedClean)console.warn('미커밋 변경이 있습니다. 운영 후보 확정 전 커밋 후 재검증하세요.');
