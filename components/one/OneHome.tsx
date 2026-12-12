import ChapterExplorer from './ChapterExplorer';
import ServicePlatform from './ActivityLounge';
import OneHeader from './HubHeader';
import { getHubViewer } from '@/lib/auth/hub-viewer';
import './one.css';
import './app.css';
import './light.css';
import './relief.css';
import './service-directory.css';

const stages = [ ['one-visit', '방문', '나와 맞는 챕터 찾기'], ['one-join', '가입', '멤버십 시작하기'], ['one-welcome', '온보딩', '첫 활동 준비하기'], ['one-grow', '활동·성장', '배우고 연결되기'], ['one-renew', '갱신', '성장을 이어가기'] ];

export default async function OneHome() {
  const current = await getHubViewer();
  return <div id="bni-one-journey">
    <a className="one-skip" href="#one-main">본문으로 바로가기</a>
    <div className="light-utility"><a href="https://bnikorea.com/ko/index">BNI 코리아 소개 ↗</a><span>한국</span></div>
    <OneHeader />
    <main id="one-main"><ChapterExplorer />
      <section className="one-journey" id="one-path" aria-label="멤버의 여정"><div className="one-journey-intro"><strong>첫 만남부터, 꾸준한 성장까지.</strong><span>지금 나에게 필요한 다음 단계를 찾아보세요.</span></div><nav className="one-stages" aria-label="멤버 생애주기별 안내">{stages.map(([id, title, description], index) => <a key={id} className="one-stage" href={id === 'one-welcome' ? 'https://welcome-bnikorea.com' : `#${id}`}><small>0{index + 1}</small><b>{title}</b><em>{description}</em></a>)}</nav></section>
      <ServicePlatform signedIn={!!current} trial={current?.trial} separatePay={current?.separatePay} />
    </main>
    <footer className="one-footer"><div><strong>BNI KOREA · HUB</strong><p>첫 만남부터 성장까지, BNI ONE.</p></div><p>지도: <a href="https://www.geoboundaries.org/api/current/gbOpen/KOR/ADM1/">geoBoundaries / Natural Earth</a> · 상세 지도 <a href="https://github.com/statgarten/maps">통계청 SGIS / statgarten (2020 경계)</a><br />지역: <a href="https://www.guardian-bnikorea.com/chapters.js">공개 챕터 목록</a> · 미팅 일정과 장소는 챕터에 확인해 주세요.</p></footer>
  </div>;
}
