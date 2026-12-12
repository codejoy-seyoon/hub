import { hubManifest, isHubPwaRequest } from '@/lib/pwa/config';

export const dynamic = 'force-dynamic';
export function GET(request: Request) {
  if (!isHubPwaRequest(request)) return new Response(null, { status: 404 });
  return Response.json(hubManifest, { headers: {
    'Content-Type': 'application/manifest+json; charset=utf-8',
    'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
  } });
}
