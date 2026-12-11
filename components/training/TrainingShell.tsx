import Link from "next/link";
import { ChatFab } from "@/components/ChatFab";
import styles from "./TrainingShell.module.css";

const navigation = [
  { href: "/training", label: "트레이닝 홈" },
  { href: "/training/schedule", label: "교육 일정" },
  { href: "/training/programs", label: "강좌 목록" },
  { href: "/training/news", label: "교육 소식" },
];

export function TrainingShell({ children }: { children: React.ReactNode }) {
  return <>
    <a className={styles.skipLink} href="#training-main">본문으로 바로가기</a>
    <header className="bni-header">
      <div className="bni-header__inner">
        <Link className={`bni-logo ${styles.logo}`} href="/training" aria-label="BNI 트레이닝 홈">
          BNI<span>TRAINING</span>
        </Link>
        <nav className="bni-nav" aria-label="트레이닝 메뉴">
          <span className="bni-nav__spacer" aria-hidden="true" />
          <ul className="bni-nav__menu">
            {navigation.map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}
          </ul>
          <div className="bni-nav__right">
            <Link className="bni-nav__email" href="/">BNI ONE</Link>
            <Link className="bni-nav__cta" href="/training/schedule">교육 일정 보기</Link>
            <details className={styles.mobileMenu}>
              <summary aria-label="트레이닝 메뉴 열기">메뉴</summary>
              <ul>
                {navigation.map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}
                <li><Link href="/">BNI ONE</Link></li>
                <li><Link href="/orders">신청·주문 조회</Link></li>
              </ul>
            </details>
          </div>
        </nav>
      </div>
    </header>
    {children}
    <footer className={styles.footer}>
      <div className="wrap">
        <div><strong>BNI KOREA · TRAINING</strong><p>배움을 실천으로, 함께하는 성장으로.</p></div>
        <nav aria-label="트레이닝 하단 메뉴">
          {navigation.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          <Link href="/orders">신청·주문 조회</Link><Link href="/">BNI ONE</Link>
        </nav>
      </div>
    </footer>
    <ChatFab />
  </>;
}
