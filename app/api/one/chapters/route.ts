import { parseRoster } from '@/lib/one/catalog';

export async function GET() {
  try {
    const response = await fetch('https://www.guardian-bnikorea.com/chapters.js', {
      signal: AbortSignal.timeout(8000), cache: 'no-store', redirect: 'error',
    });
    if (!response.ok) throw new Error('챕터 원본 응답 오류');
    const data = parseRoster(await response.text());
    return Response.json({ ...data, checkedAt: new Date().toISOString() }, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' },
    });
  } catch {
    return Response.json({ error: '최신 챕터 목록을 확인하지 못했습니다.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
