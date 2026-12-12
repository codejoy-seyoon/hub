import { getHubSession } from '@/lib/auth/hub-session-server';
import s from './service-account.module.css';

export default async function ServiceAccount() {
  const current = await getHubSession();
  if (!current) return null;
  return <nav className={s.bar} aria-label="내 Hub 계정">
    <a href="/" className={s.home}>← BNI Hub</a>
    {process.env.HUB_DEPLOYMENT_STAGE === 'test' &&
      <span className={s.test}>테스트 화면 · 결제 불가</span>}
    <a className={s.name} href="/account/settings">{current.profile.name} 대표님</a>
    <a href="/notifications">알림</a>
    <a href="/orders">내 주문</a>
  </nav>;
}
