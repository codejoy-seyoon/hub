'use client';

import { useEffect, useRef, useState } from 'react';
import seed from '@/lib/one/map-data.json';
import NationalMap from './NationalMap';
import DetailMap from './DetailMap';
import { chaptersIn, mergeRoster, type Catalog } from '@/lib/one/catalog';

const dateText = (value: string) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
const jump = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }));

export default function ChapterExplorer() {
  const [catalog, setCatalog] = useState<Catalog>(seed);
  const [selection, setSelection] = useState({ region: '', area: '', chapter: '' });
  const [feedback, setFeedback] = useState('');
  const [visit, setVisit] = useState(false);
  const [refreshState, setRefreshState] = useState('');
  const currentCatalog = useRef(catalog);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (document.hidden || refreshing) return;
      refreshing = true;
      try {
        const response = await fetch('/api/one/chapters', { signal: controller.signal });
        if (!response.ok) throw new Error('갱신 실패');
        const data = await response.json();
        const next = mergeRoster(currentCatalog.current, data, data.checkedAt);
        if (!active) return;
        currentCatalog.current = next;
        setCatalog(next);
        setSelection(previous => ({ ...previous, chapter: chaptersIn(next.regions[previous.region]).some(c => c.id === previous.chapter) ? previous.chapter : '' }));
        setRefreshState('');
      } catch {
        if (active) setRefreshState('최신 목록 확인이 지연되어 마지막으로 확인한 자료를 보여드립니다.');
      } finally { refreshing = false; }
    };
    void refresh();
    const timer = setInterval(refresh, 5 * 60 * 1000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { active = false; controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  const region = catalog.regions[selection.region];
  const all = chaptersIn(region);
  const chapters = selection.area ? region?.areas.find(area => area.name === selection.area)?.chapters || [] : all;
  const chosen = all.find(chapter => chapter.id === selection.chapter);
  const selectRegion = (name: string) => { setSelection({ region: name, area: '', chapter: '' }); setVisit(false); setFeedback(''); if (name) jump('one-map-detail'); };
  const selectArea = (name: string) => { setSelection(previous => ({ ...previous, area: name, chapter: '' })); setVisit(false); };
  const selectChapter = (id: string) => { setSelection(previous => ({ ...previous, chapter: id })); setVisit(false); setFeedback(''); };
  const showVisit = () => { if (!chosen) { setFeedback('활동할 지역과 방문할 챕터를 선택해 주세요.'); return; } setVisit(true); setFeedback(''); jump('one-visit-guide'); };
  return <>
    <section className="one-hero" id="one-visit" aria-label="첫 만남과 챕터 방문">
      <div className="one-hero-copy"><div className="one-concept">BNI ONE</div><h1>우리, 어디에서<br />연결될까요?</h1><p className="one-hero-sub">챕터 방문을 신청해보세요</p>
        <form className="one-visit-form" onSubmit={event => { event.preventDefault(); showVisit(); }}>
          <div className="one-select-row"><label className="one-field">활동할 지역<select value={selection.region} onChange={event => selectRegion(event.target.value)}><option value="">지역 선택</option>{Object.keys(catalog.regions).map(name => <option key={name}>{name}</option>)}</select></label><label className="one-field">방문할 챕터<select disabled={!region} value={selection.chapter} onChange={event => selectChapter(event.target.value)}><option value="">{region ? '챕터 선택' : '지역을 먼저 선택하세요'}</option>{all.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.area} · {chapter.name}</option>)}</select></label></div>
          <div className="one-actions"><button className="one-action" type="submit">챕터 방문 신청 <span aria-hidden="true">→</span></button><a className="one-sub-action" href="#one-path">BNI 활동 알아보기</a></div><p className="one-feedback" role="status">{feedback}</p>
        </form>
      </div>
      <NationalMap catalog={catalog} selected={selection.region} onSelect={selectRegion} />
    </section>
    {region && <section className="one-map-detail" id="one-map-detail" aria-label="지역별 챕터 상세 지도">
      <nav className="one-map-breadcrumb" aria-label="선택한 지역"><button className="one-map-back" onClick={() => { selectRegion(''); jump('one-visit'); }}>← 전국 지도</button><span>/</span><span>{[selection.region, selection.area].filter(Boolean).join(' / ')}</span></nav>
      <div className="one-map-heading-row"><h2>{selection.region}에서 연결돼요.</h2><p className="one-data-date">목록 갱신 {dateText(catalog.updatedAt)}<br />자료 확인 {dateText(catalog.checkedAt)}</p></div>
      {refreshState && <p className="one-refresh-status" role="status">{refreshState}</p>}
      <div className="one-map-detail-grid"><div><DetailMap key={selection.region} region={region} selected={selection.area} onSelect={selectArea} /><p className="one-detail-map-note">권역을 누르면 챕터 목록이 바뀝니다.<br />BNI 권역은 대표 위치로 표시하며, 실제 모임 장소와 다를 수 있습니다.</p></div>
        <div><div className="one-area-selection"><div><h3>{selection.area || `${selection.region} 전체`}</h3><p aria-live="polite">{chapters.length}개 챕터</p></div>{selection.area && <button className="one-area-all" onClick={() => selectArea('')}>지역 전체 보기</button>}</div>
          <div className="one-chapter-scroll" role="region" aria-label="선택 지역의 챕터 목록" key={`${selection.region}/${selection.area}`}>{chapters.map(chapter => <button className="one-chapter-row" key={chapter.id} aria-pressed={selection.chapter === chapter.id} aria-label={`${chapter.name} 챕터, ${chapter.area}`} onClick={() => selectChapter(chapter.id)}><span><strong>{chapter.name}</strong><small>{chapter.area}</small></span><span aria-hidden="true">›</span></button>)}{!chapters.length && <p className="one-detail-empty">이 권역에 등록된 챕터가 없습니다.</p>}</div>
          {chosen && <div className="one-chapter-card" aria-live="polite"><h3>{chosen.name} 챕터</h3><p>{chosen.region} · {chosen.area}<br />미팅 일정과 장소를 확인하고 첫 만남을 준비하세요.</p><button className="one-action" onClick={showVisit}>챕터 방문 신청 →</button></div>}
        </div>
      </div>
      {visit && chosen && <div className="one-visit-guide" id="one-visit-guide" role="region" aria-label="챕터 방문 안내"><div><h3>{chosen.area} · {chosen.name} 챕터 방문 안내</h3><p>공식 참관 신청 페이지에서 방문을 접수할 수 있어요. 선택한 챕터명은 신청 페이지에 자동으로 전달되지 않으니, 방문 희망 지역과 함께 알려주세요.</p></div><a className="one-action" href="https://bnikorea.com/ko/joinus" target="_blank" rel="noreferrer">공식 방문 신청으로 이동 ↗</a></div>}
    </section>}
  </>;
}
