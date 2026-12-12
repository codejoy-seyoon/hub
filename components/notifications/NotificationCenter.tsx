'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { notificationHref, sourceLabels, sources, type HubNotification, type Inbox } from '@/lib/notifications/model';
import InstallButton from '@/components/pwa/InstallButton';
import { useHubPwa } from '@/components/pwa/HubPwaProvider';
import s from './notifications.module.css';
import NotificationTools from './NotificationTools';

const examples:HubNotification[] = [
  ['hq','새로운 멤버 활동 안내가 도착했어요','본사 공지와 서비스 소식을 이곳에서 함께 확인하세요. 이 알림은 화면 확인용 예시입니다.','/guide'],
  ['training','신청한 트레이닝을 확인해 주세요','교육 일정과 참여 안내가 도착하는 모습을 보여주는 예시입니다. 실제 신청 내역은 아닙니다.','/training'],
  ['store','주문 소식을 한곳에서 확인하세요','결제부터 배송까지 구매에 관한 안내가 표시됩니다. 실제 주문이나 결제는 발생하지 않았습니다.','/store'],
  ['space','예약한 공간의 이용 안내','예약 일정과 방문 안내를 함께 확인하는 예시입니다. 실제 예약은 아닙니다.','/spaces'],
  ['library','멤버를 위한 새 자료가 등록됐어요','권한이 있는 자료에 관한 알림을 확인하는 예시입니다.','/library'],
].map(([source,title,body,href],i)=>({id:`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,source:source as HubNotification['source'],title,body,href,created_at:new Date(Date.UTC(2026,11,12,6-i)).toISOString(),occurred_at:new Date(Date.UTC(2026,11,12,6-i)).toISOString(),read_at:i<3?null:'2026-12-12T08:00:00Z'}));

function Bell() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>; }
function Details({item,onClose}:{item:HubNotification;onClose:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current;el?.showModal();return()=>el?.close();},[]);
  const href=notificationHref(item.href);
  return <dialog ref={ref} className={s.dialog} onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose();}} aria-labelledby="notification-title"><div>
    <button type="button" className={s.close} onClick={onClose} aria-label="알림 닫기">×</button>
    <span className={s.source}>{sourceLabels[item.source]}</span><h2 id="notification-title">{item.title}</h2><p>{item.body}</p>
    <time dateTime={item.occurred_at}>{formatDate(item.occurred_at)}</time>
    {href!=='/notifications' && <a href={href} className={s.primary}>관련 내용 보기 <span aria-hidden="true">↗</span></a>}
  </div></dialog>;
}
const formatDate=(value:string)=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(value));

export default function NotificationCenter({preview=false}:{preview?:boolean}) {
  const pwa=useHubPwa();
  const [data,setData]=useState<Inbox|null>(null);
  const [sample,setSample]=useState(examples);
  const [onlyUnread,setOnlyUnread]=useState(false),[source,setSource]=useState('');
  const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState('');
  const [selected,setSelected]=useState<HubNotification|null>(null);
  const requestId=useRef(0);
  const load=useCallback(async(cursor:string|null=null)=>{
    const id=++requestId.current;
    setLoading(true);setError('');
    if(preview) {
      setData({items:sample.filter(n=>(!onlyUnread||!n.read_at)&&(!source||n.source===source)),unreadCount:sample.filter(n=>!n.read_at).length,nextCursor:null,snapshotAt:new Date().toISOString()});
      setLoading(false);return;
    }
    try {
      const query=new URLSearchParams();if(onlyUnread)query.set('unread','1');if(source)query.set('source',source);if(cursor)query.set('cursor',cursor);
      const response=await fetch(`/api/notifications?${query}`,{cache:'no-store'});
      const body=await response.json();
      if(id!==requestId.current)return;
      if(!response.ok){if(response.status===401||response.status===403){setData(null);setSelected(null);}throw new Error(body.error||'load_failed');}
      setData(previous=>cursor&&previous?{...body,items:[...previous.items,...body.items.filter((n:HubNotification)=>!previous.items.some(p=>p.id===n.id))]}:body);
      window.dispatchEvent(new Event('hub-notifications-changed'));
    } catch(e) {if(id===requestId.current)setError(e instanceof Error?e.message:'load_failed');}
    finally {if(id===requestId.current)setLoading(false);}
  },[preview,sample,onlyUnread,source]);
  useEffect(()=>{void load();return()=>{requestId.current++;};},[load]);
  useEffect(()=>{
    if(preview)return;
    const refresh=()=>{if(!document.hidden)void load();};
    const interval=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);window.addEventListener('online',refresh);
    window.addEventListener('hub-session-restored',refresh);
    return()=>{clearInterval(interval);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);window.removeEventListener('hub-session-restored',refresh);};
  },[load,preview]);
  async function read(item?:HubNotification) {
    if(saving||!data)return;
    if(item?.read_at)return;
    setSaving(true);setError('');
    try {
      if(preview){setSample(rows=>rows.map(n=>(item?n.id===item.id:Date.parse(n.created_at)<=Date.parse(data.snapshotAt))&&!n.read_at?{...n,read_at:new Date().toISOString()}:n));return;}
      const response=await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(item?{ids:[item.id]}:{before:data.snapshotAt})});
      if(!response.ok){
        if(response.status===401||response.status===403){
          setData(null);setSelected(null);
          throw new Error(response.status===401?'login_required':'account_not_linked');
        }
        throw new Error('save_failed');
      }
      await load();
    }catch(e){setError(e instanceof Error?e.message:'save_failed');}finally{setSaving(false);}
  }
  const login=error==='login_required',unlinked=error==='account_not_linked';
  return <main className={s.main}>
    {preview&&<aside className={s.preview}>디자인·동작 미리보기 · 예시 알림이며 실제 발송·회원정보와 연결되지 않습니다. <a href="/notifications">실제 알림센터</a></aside>}
    <a className={s.back} href="/">← Hub</a>
    <div className={s.heading}><div><p className={s.eyebrow}>내 소식이 모이는 곳</p><h1>알림센터 {data&&data.unreadCount>0&&<span aria-label={`읽지 않은 알림 ${data.unreadCount}개`}>{data.unreadCount>99?'99+':data.unreadCount}</span>}</h1></div><button className={s.refresh} type="button" onClick={()=>void load()} disabled={loading} aria-label="알림 새로고침">↻</button></div>
    <p className={s.lead}>구매와 예약부터 새로운 기회까지, 필요한 소식을 확인하세요.</p>
    {!preview&&data&&!error&&<NotificationTools/>}
    {pwa.enabled&&!pwa.installed&&<section className={s.installBanner}><span className={s.bell}><Bell/></span><div><strong>BNI Hub를 더 가까이</strong><p>홈 화면에서 바로 열어 보세요.</p></div><InstallButton className={s.install}>설치하기 <span aria-hidden="true">↓</span></InstallButton></section>}
    <div className={s.toolbar}><div className={s.tabs} role="group" aria-label="알림 표시"><button type="button" aria-pressed={!onlyUnread} onClick={()=>setOnlyUnread(false)}>전체</button><button type="button" aria-pressed={onlyUnread} onClick={()=>setOnlyUnread(true)}>읽지 않음</button></div><button className={s.readAll} type="button" disabled={!data?.unreadCount||saving||loading} onClick={()=>void read()}>모두 읽음</button></div>
    <div className={s.filter}><label htmlFor="notification-service">서비스</label><select id="notification-service" value={source} onChange={e=>setSource(e.target.value)}><option value="">전체 서비스</option>{sources.map(k=><option key={k} value={k}>{sourceLabels[k]}</option>)}</select></div>
    {error&&<section className={s.error} role="status"><Bell/><h2>{login?'로그인하고 내 소식을 확인하세요.':unlinked?'계정 연결을 확인하고 있어요.':error==='save_failed'?'읽음 상태를 저장하지 못했어요.':'알림을 불러오지 못했어요.'}</h2><p>{login?'BNI Pay 계정으로 이용할 수 있어요.':unlinked?'BNI Pay 회원정보 연결이 완료되면 알림이 표시됩니다.':'잠시 후 다시 시도해 주세요. 기존 알림은 그대로 보관됩니다.'}</p>{login||unlinked?<a className={s.primary} href="/member?to=notifications">BNI Pay 로그인</a>:<button className={s.primary} type="button" onClick={()=>void load()}>다시 불러오기</button>}</section>}
    {!error&&!loading&&data?.items.length===0&&<section className={s.empty}><Bell/><h2>{onlyUnread?'새로운 알림을 모두 확인했어요.':'아직 도착한 알림이 없어요.'}</h2><p>{source?'선택한 서비스의 소식이 여기에 모입니다.':'새로운 소식이 도착하면 이곳에 모아드릴게요.'}</p></section>}
    <ul className={s.list} aria-label="알림 목록" aria-busy={loading}>{data?.items.map(item=><li key={item.id}><button type="button" className={`${s.item} ${!item.read_at?s.unread:''}`} onClick={()=>{setSelected(item);void read(item);}}><span className={s.itemIcon}><Bell/></span><span className={s.itemContent}><span className={s.itemMeta}><span>{sourceLabels[item.source]}</span><time dateTime={item.occurred_at}>{formatDate(item.occurred_at)}</time></span><strong>{item.title}{!item.read_at&&<i aria-label="읽지 않음"/>}</strong><span className={s.summary}>{item.body}</span></span><span className={s.chevron} aria-hidden="true">›</span></button></li>)}</ul>
    {loading&&<p className={s.loading} role="status">알림을 불러오는 중…</p>}
    {data?.nextCursor&&!loading&&<button type="button" className={s.more} onClick={()=>void load(data.nextCursor)}>이전 알림 더 보기</button>}
    {selected&&<Details item={selected} onClose={()=>setSelected(null)}/>}
  </main>;
}
