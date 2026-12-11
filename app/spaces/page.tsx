import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import SpacesExperience, { ReplaySpaceIntro } from './SpacesExperience';
import s from './spaces.module.css';

export const metadata: Metadata = {
  title: '스페이스 | BNI Hub',
  description: '208 FIELD와 C Lounge에서 모임과 협업에 맞는 공간을 만나보세요.',
};

const spaces = [
  {
    id: 'field',
    name: '서울숲포휴 208 호',
    signature: 'FIELD',
    image: '/spaces/field-overview.webp',
    imageAlt: '208 FIELD 전체 공간과 좌석 배치를 보여주는 부감도',
    description: '좋은 만남을 준비하는 공간.',
    href: 'http://127.0.0.1:8767/FIELD-preview.html#/space',
  },
  {
    id: 'seoul',
    name: '서울숲 포휴 1013호',
    signature: 'C Lounge',
    image: '/spaces/c-lounge-hall.webp',
    imageAlt: '계단식 우드 좌석과 원형 테이블이 있는 C Lounge Hall 부감도',
    description: '함께 모여, 다음 가능성을 여는 곳.',
    href: 'https://seoul.coachingtown.com',
  },
];

export default function SpacesPage() {
  return <SpacesExperience><div className={s.page}>
    <a className={s.skip} href="#space-selection">공간 선택으로 바로가기</a>
    <header className={s.header}>
      <Link href="/" className={s.brand} aria-label="BNI Hub 홈"><strong>BNI</strong><span>Hub</span></Link>
      <Link href="/#one-grow" className={s.back}>Hub로 돌아가기 <span aria-hidden="true">↗</span></Link>
    </header>
    <main className={s.main} id="space-selection">
      <div className={s.navigation}>
        <nav className={s.breadcrumb} aria-label="현재 위치"><Link href="/">BNI Hub</Link><span aria-hidden="true">/</span><span aria-current="page">스페이스</span></nav>
        <ReplaySpaceIntro />
      </div>
      <div className={s.heading}>
        <p className={s.eyebrow}>만남을 위한 공간</p>
        <h1 id="space-title" tabIndex={-1}>어디에서 함께할까요<span>?</span></h1>
        <p>모임과 협업에 맞는 공간을 선택해 주세요.</p>
      </div>
      <div className={s.grid}>
        {spaces.map(space => <a key={space.id} href={space.href} className={s.card} aria-label={`${space.name} 공간 살펴보기`}>
          <div className={s.visual}>
            <span className={s.visualLabel}>{space.signature}</span>
            <Image
              src={space.image}
              alt={space.imageAlt}
              fill
              sizes="(max-width: 650px) calc(100vw - 44px), (max-width: 1176px) calc((100vw - 80px) / 2), 548px"
              className={s.visualImage}
            />
          </div>
          <div className={s.cardBody}>
            <h2>{space.name}</h2>
            <p>{space.description}</p>
            <span className={s.action}>공간 살펴보기 <span aria-hidden="true">↗</span></span>
          </div>
        </a>)}
      </div>
    </main>
    <footer className={s.footer}><span>BNI Hub</span><p>만남이 시작되는 곳, 연결이 이어지는 곳.</p></footer>
  </div></SpacesExperience>;
}
