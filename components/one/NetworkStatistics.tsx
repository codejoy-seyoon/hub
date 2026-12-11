'use client';
import {useEffect,useState} from 'react';
import {businessDisplay,snapshotStatus,validateSnapshot,type StatisticsSnapshot} from '@/lib/statistics/contract.mjs';
import './statistics.css';

export default function NetworkStatistics() {
  const [data,setData] = useState<StatisticsSnapshot|null>(null);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    let alive = true; let busy = false; let lastAttempt = 0;
    const abort = new AbortController();
    const refresh = async()=>{
      if (document.hidden || busy || Date.now()-lastAttempt<15000) return;
      busy=true;lastAttempt=Date.now();
      try {
        const response=await fetch('/api/one/statistics',{cache:'no-store',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(10000)])});
        if (!response.ok) throw new Error('unavailable');
        const value=validateSnapshot(await response.json(),Date.now(),process.env.NODE_ENV!=='production');
        if (alive) {setData(previous=>previous && Date.parse(previous.collectedAt)>Date.parse(value.collectedAt)?previous:value);setFailed(false);}
      } catch {if(alive)setFailed(true);} finally {busy=false;}
    };
    void refresh();
    const timer=window.setInterval(()=>void refresh(),300000);
    const visible=()=>void refresh();
    document.addEventListener('visibilitychange',visible);
    return()=>{alive=false;abort.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
  },[]);
  const business=data ? businessDisplay(data.values.businessEok) : null;
  const items=[
    {label:'전국 챕터',value:data?.values.chapters,unit:'개',decimals:0},
    {label:'함께하는 멤버',value:data?.values.members,unit:'명',decimals:0},
    {label:'멤버가 만든 비즈니스',value:business?.value,unit:business?.unit || '조 원',decimals:business?.decimals || 0},
  ];
  return <section className="one-network-stats" aria-labelledby="one-network-title">
    <div className="one-network-heading"><span>BNI 코리아</span><h2 id="one-network-title">함께 만들어가는 성장.</h2></div>
    <dl>{items.map(item=><div key={item.label}><dt>{item.label}</dt><dd>{item.value===undefined?'—':item.value.toLocaleString('ko-KR',{minimumFractionDigits:item.decimals,maximumFractionDigits:item.decimals})}<small>{item.unit}</small></dd></div>)}</dl>
    <p className="one-network-status" role="status">{data?snapshotStatus(data,failed):failed?'통계 연결을 확인하고 있습니다.':'통계를 불러오는 중입니다.'}</p>
    {data && <p className="one-network-period">비즈니스 성과는 {data.period.businessFrom.slice(0,4)}년부터 {data.period.businessThrough.replace('-','년 ')}월까지의 누적 집계입니다.</p>}
  </section>;
}
