import {validateSnapshot, STALE_AFTER_MS} from '@/lib/statistics/contract.mjs';

export const dynamic = 'force-dynamic';
export async function GET() {
  const endpoint = process.env.BNI_STATISTICS_URL;
  if (!endpoint) return Response.json({error:'통계 연결을 준비하고 있습니다.'},{status:503,headers:{'Cache-Control':'no-store'}});
  try {
    const url = new URL(endpoint);
    const local = process.env.NODE_ENV !== 'production' && ['127.0.0.1','localhost'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('Invalid endpoint');
    const response = await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Statistics unavailable');
    const snapshot = validateSnapshot(await response.json(),Date.now(),local);
    return Response.json({...snapshot,stale:Date.now()-Date.parse(snapshot.collectedAt)>STALE_AFTER_MS},{headers:{'Cache-Control':'no-store'}});
  } catch {
    return Response.json({error:'최신 통계를 확인하지 못했습니다.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
