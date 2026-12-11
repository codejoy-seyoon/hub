'use client';

import Image from 'next/image';
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import s from './intro.module.css';

const ReplayContext = createContext<(() => void) | null>(null);
const SCENE_DURATION = 5000;
const scenes = [
  { name: '서울숲', image: '/spaces/forest-lake.webp', title: ['도시의 속도를,', '잠시 내려놓고.'], description: '햇살이 머무는 서울숲에서 시작합니다.', next: '산책길로' },
  { name: '숲길', image: '/spaces/forest-sunlight.webp', title: ['초록을 지나,', '마음이 열리는 시간.'], description: '나무 사이로 스며드는 빛을 따라.', next: '숲 곁의 공간으로' },
  { name: '우리의 만남', image: '/spaces/forest-trees.webp', title: ['숲 곁에서,', '우리의 만남이 시작됩니다.'], description: '서울숲 포휴, 서로 다른 두 공간에서 이어지는 만남.', next: '함께할 공간 선택하기' },
];

function ForestIntro({ onComplete }: { onComplete: () => void }) {
  const [scene, setScene] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstImage = useRef<HTMLImageElement>(null);
  const finishing = useRef(false);
  const finish = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    setLeaving(true);
  }, []);

  useEffect(() => {
    if (firstImage.current?.complete) setReady(true);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      setReducedMotion(motion.matches);
      if (motion.matches) setPaused(true);
    };
    const onVisibility = () => { if (document.hidden) setPaused(true); };
    syncMotion();
    if (document.hidden) setPaused(true);
    motion.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', onVisibility);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      motion.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!ready || paused || leaving) return;
    const timer = window.setInterval(() => setElapsed(value => value + 100), 100);
    return () => window.clearInterval(timer);
  }, [ready, paused, leaving]);

  useEffect(() => {
    if (elapsed < SCENE_DURATION) return;
    if (scene === scenes.length - 1) finish();
    else { setScene(value => value + 1); setElapsed(0); }
  }, [elapsed, scene, finish]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(onComplete, reducedMotion ? 0 : 700);
    return () => window.clearTimeout(timer);
  }, [leaving, onComplete, reducedMotion]);

  function choose(index: number) {
    setScene(index);
    setElapsed(0);
    setPaused(true);
  }

  const current = scenes[scene];
  return <main
    className={`${s.intro} ${paused ? s.paused : ''} ${leaving ? s.leaving : ''}`}
    aria-label="서울숲, 만남을 위한 공간"
    onKeyDown={event => { if (event.key === 'Escape') finish(); }}
  >
    <div className={s.visuals} aria-hidden="true">
      {scenes.map((item, index) => <div key={item.name} className={`${s.scene} ${index === scene ? s.active : ''}`}>
        <Image
          ref={index === 0 ? firstImage : undefined}
          src={item.image} alt="" fill sizes="100vw" loading="eager"
          onLoad={index === 0 ? () => setReady(true) : undefined}
          onError={index === 0 ? () => setReady(true) : undefined}
        />
      </div>)}
    </div>
    <div className={s.shade} aria-hidden="true" />
    <header className={s.header}>
      <Link href="/" className={s.brand} aria-label="BNI Hub 홈">
        <span><strong>BNI</strong> Hub</span><small>공간 안내 · 서울숲</small>
      </Link>
      <button type="button" className={s.skip} onClick={finish}>바로 공간 선택 <span aria-hidden="true">↗</span></button>
    </header>
    <div className={s.copy}>
      <p className={s.eyebrow}>서울숲 · 0{scene + 1}</p>
      <h1 ref={heading} tabIndex={-1}><span key={scene} className={s.copyText}>{current.title[0]}<br /><em>{current.title[1]}</em></span></h1>
      <p className={s.description}>{current.description}</p>
    </div>
    <footer className={s.controls}>
      <div className={s.steps} aria-label="공간으로 향하는 풍경">
        {scenes.map((item, index) => <button
          type="button" key={item.name} onClick={() => choose(index)}
          aria-current={scene === index ? 'step' : undefined} aria-label={`${item.name} 풍경 보기`}
        >
          <span className={s.stepLabel}><small>0{index + 1}</small>{item.name}</span>
          <span className={s.progress} aria-hidden="true"><i style={{ width: `${index < scene ? 100 : index === scene ? Math.min(elapsed / SCENE_DURATION * 100, 100) : 0}%` }} /></span>
        </button>)}
      </div>
      <button type="button" className={s.pause} aria-label={paused ? '자동재생 시작' : '자동재생 일시정지'} onClick={() => setPaused(value => !value)}>
        <span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span>
      </button>
      <button type="button" className={s.next} onClick={() => scene === scenes.length - 1 ? finish() : choose(scene + 1)}>
        {current.next}<span aria-hidden="true">→</span>
      </button>
    </footer>
  </main>;
}

export function ReplaySpaceIntro() {
  const replay = useContext(ReplayContext);
  return <button type="button" className={s.replay} onClick={() => replay?.()}>서울숲 인트로 다시 보기 <span aria-hidden="true">↺</span></button>;
}

export default function SpacesExperience({ children }: { children: ReactNode }) {
  const [showIntro, setShowIntro] = useState(true);
  const selection = useRef<HTMLDivElement>(null);
  const complete = useCallback(() => setShowIntro(false), []);
  const replay = useCallback(() => setShowIntro(true), []);

  useEffect(() => {
    if (showIntro) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    selection.current?.querySelector<HTMLHeadingElement>('#space-title')?.focus({ preventScroll: true });
  }, [showIntro]);

  return <ReplayContext.Provider value={replay}>
    {showIntro && <ForestIntro onComplete={complete} />}
    <div ref={selection} hidden={showIntro} className={showIntro ? undefined : s.selection}>{children}</div>
  </ReplayContext.Provider>;
}
