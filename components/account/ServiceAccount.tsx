import { getHubViewer } from '@/lib/auth/hub-viewer';
import s from './service-account.module.css';

export default async function ServiceAccount() {
  const current = await getHubViewer();
  if (!current) return null;
  return <nav className={s.bar} aria-label="내 Hub 계정">
    <a href="/" className={s.home}>← BNI Hub</a>
    {process.env.HUB_DEPLOYMENT_STAGE === 'test' &&
      <span className={s.test}>테스트 화면 · 결제 불가</span>}
    {process.env.HUB_DEPLOYMENT_STAGE === 'production' && process.env.HUB_COMMERCE_ENABLED!=='1' &&
      <span className={s.test}>Hub 결제 준비 중</span>}
    <a className={s.name} href="/account/settings">{current.profile.name} 대표님{current.trial?' · 개발용':''}</a>
    <a href="/notifications">알림</a>
    <a href="/orders">내 주문</a>
  </nav>;
}
