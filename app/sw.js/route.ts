import { isHubPwaRequest } from '@/lib/pwa/config';
import { hubWorkerSource } from '@/lib/pwa/worker';

export const dynamic = 'force-dynamic';
export function GET(request: Request) {
  if (!isHubPwaRequest(request)) return new Response(null, { status: 404 });
  return new Response(hubWorkerSource, { headers: {
    'Content-Type': 'application/javascript; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0', 'Service-Worker-Allowed': '/',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'",
  } });
}
