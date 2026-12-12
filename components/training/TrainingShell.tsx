import { isHubSite } from "@/lib/one/hub-site";
import Link from "next/link";
import { ChatFab } from "@/components/ChatFab";
import styles from "./TrainingShell.module.css";

const navigation = [
  { href: "/training", label: "트레이닝 홈" },
  { href: "/training/schedule", label: "교육 일정" },
  { href: "/training/programs", label: "교육 과정" },
  { href: "/training/news", label: "교육 소식" },
];

export function TrainingShell({ children }: { children: React.ReactNode }) {
  return <>
    <a className={styles.skipLink} href="#training-main">본문으로 바로가기</a>

    {children}
    <footer className={styles.footer}>
      <div className="wrap">
        <div><strong>BNI KOREA · TRAINING</strong><p>배움을 실천으로, 함께하는 성장으로.</p></div>
        <nav aria-label="트레이닝 하단 메뉴">
          {navigation.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          {!isHubSite() && <Link href="/orders?service=training">트레이닝 주문 내역</Link>}<Link href="/">BNI Hub</Link>
        </nav>
      </div>
    </footer>
    <ChatFab />
  </>;
}
