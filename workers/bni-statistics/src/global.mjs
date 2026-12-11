import {validateGlobalSnapshot} from '../../../lib/statistics/contract.mjs';

const SOURCE = 'https://bnikorea.com/ko/index';
const KEY = 'public/global.json';
const TTL = 300000;
const text = value => value.replace(/<[^>]*>/g,'').replace(/&#(x[0-9a-f]+|\d+);/gi,(_,code)=>String.fromCodePoint(code[0].toLowerCase()==='x'?parseInt(code.slice(1),16):Number(code))).replace(/&nbsp;/g,' ').trim();
function count(value) {
  const match = text(value).replaceAll(',','').match(/^(\d+(?:\.\d+)?)([KMB])?$/i);
  if (!match) throw new Error('글로벌 수치 형식 오류');
  return Number(match[1]) * ({K:1000,M:1000000,B:1000000000}[match[2]?.toUpperCase()] || 1);
}
export function parseGlobal(html, now = Date.now()) {
  const values = {};
  for (const block of html.matchAll(/<div\b[^>]*class=["'][^"']*\bbni-global-stats__item\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi)) {
    const value = block[1].match(/<span\b[^>]*class=["'][^"']*\bbni-global-stats__value\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const label = block[1].match(/<span\b[^>]*class=["'][^"']*\bbni-global-stats__label\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    if (!value || !label) continue;
    const name = text(label[1]);
    const key = /^(챕터|chapters?)$/i.test(name) ? 'chapters' : /^(회원|멤버|members?)$/i.test(name) ? 'members' : null;
    if (!key) continue;
    const number = count(value[1]);
    if (key in values && values[key] !== number) throw new Error('글로벌 원본 수치가 중복·불일치합니다.');
    values[key] = number;
  }
  return validateGlobalSnapshot({schemaVersion:1,source:'bni-global-cms',sourceUrl:SOURCE,checkedAt:new Date(now).toISOString(),values},now);
}
export async function readGlobal(env, fetcher=fetch, now=Date.now()) {
  const object = await env.STATISTICS.get(KEY);
  let previous;
  try { previous=object?validateGlobalSnapshot(await object.json(),now):null; } catch { previous=null; }
  if (previous && now-Date.parse(previous.checkedAt)<TTL) return previous;
  try {
    const response = await fetcher(SOURCE,{headers:{Accept:'text/html','User-Agent':'BNIKoreaStats/1.0'},redirect:'manual',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('글로벌 원본 조회 실패: HTTP ' + response.status);
    const html=await response.text();
    if (html.length>2000000) throw new Error('원본 크기 초과');
    const data=parseGlobal(html,now);
    const condition=new Headers(object?{'If-Match':object.httpEtag}:{'If-None-Match':'*'});
    await env.STATISTICS.put(KEY,JSON.stringify(data),{onlyIf:condition,httpMetadata:{contentType:'application/json'}});
    return data;
  } catch (error) {
    console.warn('Global statistics refresh:',error.message);
    if (previous) return {...previous,upstreamUnavailable:true};
    throw error;
  }
}
