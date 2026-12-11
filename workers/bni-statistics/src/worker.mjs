import {validateSnapshot, STALE_AFTER_MS} from '../../../lib/statistics/contract.mjs';
import {readGlobal} from './global.mjs';

const KEY = 'public/korea.json';
const MAX_BYTES = 8192;
function json(data,status=200,headers={}) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
}
async function authorized(request,secret) {
  if (!secret || secret.length < 32) return false;
  const expected = new TextEncoder().encode(`Bearer ${secret}`);
  const actual = new TextEncoder().encode(request.headers.get('Authorization') || '');
  const hashes = await Promise.all([expected,actual].map(value=>crypto.subtle.digest('SHA-256',value)));
  const a = new Uint8Array(hashes[0]), b = new Uint8Array(hashes[1]);
  let difference = 0;
  for (let i=0;i<a.length;i++) difference |= a[i] ^ b[i];
  return difference === 0;
}
async function body(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > MAX_BYTES) throw new Error('body');
  const reader = request.body.getReader();
  const chunks = []; let size = 0;
  while (true) {
    const {done,value} = await reader.read(); if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {await reader.cancel();throw new Error('body');}
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) {bytes.set(chunk,offset);offset += chunk.length;}
  return JSON.parse(new TextDecoder().decode(bytes));
}
export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/entry-assets/') && ['GET','HEAD'].includes(request.method)) {
      return env.ASSETS ? env.ASSETS.fetch(request) : json({error:'이미지 연결을 준비하고 있습니다.'},404);
    }
    if (!['/v1/korea','/v1/global'].includes(url.pathname)) return json({error:'없는 통계 경로입니다.'},404);
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',');
    const cors = origin && allowed.includes(origin) ? {'Access-Control-Allow-Origin':origin,'Vary':'Origin'} : {};
    if (origin && !allowed.includes(origin)) return json({error:'허용되지 않은 화면입니다.'},403);
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Max-Age':'600'}});
    if (url.pathname === '/v1/global') {
      if (!['GET','HEAD'].includes(request.method)) return json({error:'글로벌 통계는 읽기 전용입니다.'},405,{...cors,Allow:'GET, HEAD, OPTIONS'});
      try {
        const response=json(await readGlobal(env),200,cors);
        return request.method === 'HEAD' ? new Response(null,response) : response;
      } catch { return json({error:'글로벌 통계 원본을 확인하지 못했습니다.'},503,cors); }
    }
    if (['GET','HEAD'].includes(request.method)) {
      try {
        const object = await env.STATISTICS.get(KEY);
        if (!object) return json({code:'NO_SNAPSHOT',error:'아직 검증된 통계가 없습니다.'},503,cors);
        const stored = await object.json();
        const data = validateSnapshot(stored,Date.now(),env.ALLOW_PREVIEW === 'true');
        const response = json({...data,publishedAt:stored.publishedAt,stale:Date.now()-Date.parse(data.collectedAt)>STALE_AFTER_MS},200,cors);
        return request.method === 'HEAD' ? new Response(null,response) : response;
      } catch { return json({error:'통계 저장소를 확인하지 못했습니다.'},503,cors); }
    }
    if (request.method !== 'PUT') return json({error:'지원하지 않는 요청입니다.'},405,{Allow:'GET, HEAD, PUT, OPTIONS'});
    // A browser never receives the publication credential. CORS is not authentication.
    if (origin || !(await authorized(request,env.WRITE_TOKEN))) return json({error:'게시 인증이 필요합니다.'},401);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({error:'JSON 형식이 필요합니다.'},415);
    let snapshot;
    try {
      snapshot = validateSnapshot(await body(request),Date.now(),env.ALLOW_PREVIEW === 'true');
      if (!snapshot.preview && Date.now()-Date.parse(snapshot.collectedAt)>6*3600000) throw new Error('새로 집계한 결과가 필요합니다.');
    } catch {return json({error:'검증된 집계 형식·기간·숫자를 확인해 주세요.'},422);}
    try {
      for (let attempt=0;attempt<3;attempt++) {
        const current = await env.STATISTICS.get(KEY);
        const previous = current ? await current.json() : null;
        if (previous?.runId === snapshot.runId) {
          const old = validateSnapshot(previous,Date.now(),env.ALLOW_PREVIEW === 'true');
          return JSON.stringify(old) === JSON.stringify(snapshot)
            ? json({ok:true,runId:snapshot.runId,unchanged:true})
            : json({error:'같은 실행 번호에 다른 집계가 있습니다.'},409);
        }
        if (previous && Date.parse(previous.collectedAt)>=Date.parse(snapshot.collectedAt)) return json({error:'이전 시각의 결과로 덮어쓸 수 없습니다.'},409);
        const serialized = JSON.stringify({...snapshot,publishedAt:new Date().toISOString()});
        // Keep approved aggregate candidates only; never store member lists or credentials.
        await env.STATISTICS.put(`history/${snapshot.runId}.json`,serialized,{httpMetadata:{contentType:'application/json'}});
        const condition = new Headers(current ? {'If-Match':current.httpEtag} : {'If-None-Match':'*'});
        const written = await env.STATISTICS.put(KEY,serialized,{onlyIf:condition,httpMetadata:{contentType:'application/json',cacheControl:'no-store'}});
        if (written) return json({ok:true,runId:snapshot.runId,unchanged:false});
      }
      return json({error:'다른 집계가 먼저 저장되었습니다. 재확인이 필요합니다.'},409);
    } catch {return json({error:'통계 저장에 실패했습니다. 이전 결과를 유지합니다.'},503);}
  }
};
