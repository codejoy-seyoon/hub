const services={
  challenge:{title:'챌린지',href:'https://www.guardian-bnikorea.com/'},
  lounge:{title:'C Lounge',href:'https://seoul.coachingtown.com/'},
};

// 외부 페이지에는 Hub의 계정 정보와 복귀 경로를 넘기지 않는다.
export default function ServiceView({service}:{service:keyof typeof services}){
  const {title,href}=services[service];
  return <main className="flex flex-col" style={{height:'calc(100dvh - var(--hub-height, 76px))'}}>
    <div className="flex min-h-11 items-center justify-between gap-3 border-b border-slate-100 px-5 text-sm">
      <h1 className="font-semibold">{service==='lounge'&&<a className="mr-2 text-slate-500" href="/spaces">← 스페이스</a>}{title}</h1>
      <a href={href} target="_blank" rel="noreferrer noopener" className="text-slate-600">새 창에서 열기 ↗</a>
    </div>
    <iframe title={title} src={href} className="w-full min-h-0 flex-1 border-0" referrerPolicy="no-referrer"
      sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"/>
  </main>;
}
