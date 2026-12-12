import { isHubSite } from '@/lib/one/hub-site';
import s from './service-account.module.css';

// 결제 가능 여부만 표시한다. 로그인과 주문 이동은 상위 Hub 메뉴에서 처리한다.
export default function ServiceAccount() {
  if(!isHubSite())return null;
  const testing=process.env.HUB_DEPLOYMENT_STAGE==='test';
  if(!testing && process.env.HUB_COMMERCE_ENABLED==='1')return null;
  return <p className={s.test}>{testing?'테스트 화면 · 결제 불가':'Hub 결제 준비 중'}</p>;
}
