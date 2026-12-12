import { z } from 'zod';
export const sources = ['pay','store','training','space','stay','event','library','community','hq'] as const;
export type NotificationSource = typeof sources[number];
export const sourceLabels: Record<NotificationSource,string> = { pay:'BNI Pay',store:'스토어',training:'트레이닝',space:'스페이스',stay:'스테이',event:'이벤트',library:'자료실',community:'커뮤니티',hq:'본사 공지' };
export type HubNotification = { id:string; source:NotificationSource; title:string; body:string; href:string; created_at:string; occurred_at:string; read_at:string|null };
export type Inbox = { items:HubNotification[]; unreadCount:number; nextCursor:string|null; snapshotAt:string };
export const readSchema = z.union([
  z.object({ ids:z.array(z.string().uuid()).min(1).max(100) }).strict(),
  z.object({ before:z.string().datetime({ offset:true }) }).strict(),
]);
const hosts = new Set(['hub.bnikorea.com','pay.bnikorea.com','store.bnikorea.com','event.bnikorea.com','welcome-bnikorea.com','seoul.coachingtown.com','kissamoon.coachingtown.com']);
export function notificationHref(href:string):string {
  if (/[\u0000-\u0020\\]/.test(href)) return '/notifications';
  if (href.startsWith('/') && !href.startsWith('//')) return href;
  try { const url = new URL(href); if (url.protocol==='https:' && hosts.has(url.hostname) && !url.username && !url.password && !url.port) return url.href; } catch {}
  return '/notifications';
}
export const cursorSchema = z.object({ created_at:z.string().datetime({offset:true}), id:z.string().uuid() }).strict();
export function encodeCursor(item:Pick<HubNotification,'created_at'|'id'>) { return encodeURIComponent(JSON.stringify({created_at:item.created_at,id:item.id})); }
export function decodeCursor(value:string|null) {
  if (!value) return null;
  if (value.length>400) throw new Error('invalid cursor');
  return cursorSchema.parse(JSON.parse(decodeURIComponent(value)));
}
