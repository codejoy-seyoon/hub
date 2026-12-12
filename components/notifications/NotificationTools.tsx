'use client';
import {useEffect,useState,type FormEvent} from 'react';
import s from './tools.module.css';

type Settings={publicKey:string|null;canSend:boolean;staff:boolean;configured:boolean;endpointHash:string|null;trial:boolean;retry:boolean;phoneTrial:string|null};
const devices='/api/notifications/push';
const hasPush=()=>window.isSecureContext&&'Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window;
function decodeKey(raw:string){
  return Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
}
async function hash(raw:string){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),v=>v.toString(16).padStart(2,'0')).join('');
}
export default function NotificationTools(){
  const [settings,setSettings]=useState<Settings|null>(null);
  const [active,setActive]=useState(false);
  const [busy,setBusy]=useState(false);
  const [authorizing,setAuthorizing]=useState(false);
  const [note,setNote]=useState('');
  const [testId,setTestId]=useState('');
  const [receipt,setReceipt]=useState<{id:string;requested:boolean}|null>(null);
  useEffect(()=>{
    if(!('serviceWorker' in navigator))return;
    const receive=(event:MessageEvent)=>{
      const data=event.data;
      if(event.source===navigator.serviceWorker.controller&&data?.type==='HUB_PUSH_RECEIPT'&&
        typeof data.id==='string'&&typeof data.requested==='boolean'){
        setReceipt({id:data.id,requested:data.requested});
      }
    };
    navigator.serviceWorker.addEventListener('message',receive);
    return ()=>navigator.serviceWorker.removeEventListener('message',receive);
  },[]);
  const [supported,setSupported]=useState(false);
  useEffect(()=>{
    let alive=true;
    async function load(){
      const capable=hasPush();
      const response=await fetch(devices,{cache:'no-store'});
      if(!response.ok)throw new Error();
      const config:Settings=await response.json();
      const manager=capable?(await navigator.serviceWorker.getRegistration('/'))?.pushManager:null;
      const sub=await manager?.getSubscription();
      const match=!!sub&&Notification.permission==='granted'&&await hash(sub.endpoint)===config.endpointHash;
      if(!alive)return;
      setSupported(capable);
      setSettings(config);
      setActive(match);
      if(capable&&Notification.permission==='denied')setNote('알림이 차단되어 있습니다. 이 사이트의 알림 권한을 허용한 뒤 다시 켜 주세요.');
    }
    void load().catch(()=>{if(alive)setNote('알림 설정을 불러오지 못했습니다.');});
    return ()=>{alive=false;};
  },[]);
  async function trial(phone=false){
    if(busy)return;
    const headers:Record<string,string>={'x-hub-test':phone?'phone':'self'};
    if(phone){
      if(!settings?.phoneTrial)return;
      headers['x-hub-test-grant']=settings.phoneTrial;
    }
    setReceipt(null);setTestId('');
    setBusy(true);
    try{
      const response=await fetch(devices+'/test',{method:'POST',headers});
      const result=await response.json();
      setSettings(prev=>prev?{...prev,trial:false,phoneTrial:null}:null);
      if(phone){
        setNote(result.result==='accepted'?'휴대폰 푸시 1건을 발송 서비스가 접수했습니다. 휴대폰 알림창을 확인해 주세요.':result.result==='done'?'이미 사용했거나 만료된 요청입니다. 발송 내역을 확인해 주세요.':'휴대폰 푸시 접수를 확인하지 못했습니다. 발송 내역을 확인해 주세요.');
        return;
      }
      if(result.notificationId)setTestId(result.notificationId);
      setNote(result.result==='accepted'?'푸시 서비스에서 테스트 1건을 접수했습니다. 기기 알림을 확인해 주세요.':result.result==='done'?'이미 테스트를 진행했습니다.':'푸시 접수가 확인되지 않았습니다. 알림함에 글이 표시되더라도 기기 수신 여부는 별도로 확인해 주세요.');
    }catch{setNote('테스트 결과를 확인하지 못했습니다. 발송 내역을 확인해 주세요.');}
    finally{setBusy(false);}
  }
  async function toggle(){
    if(busy||!settings)return;
    setTestId('');
    setBusy(true);setNote('');
    try{
      if(active||settings.endpointHash){
        const res=await fetch(devices,{method:'DELETE'});
        if(!res.ok)throw new Error();
        setActive(false);setSettings({...settings,endpointHash:null});
        if(hasPush()){
          const sub=await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
          if(sub)await sub.unsubscribe().catch(()=>false);
        }
        setNote('이 기기의 푸시 알림을 껐습니다.');
        return;
      }
      if(!settings.publicKey||!hasPush())return;
      setAuthorizing(true);
      setNote('브라우저에서 알림을 허용해 주세요. 요청 창이 보이지 않으면 주소창의 알림 아이콘을 눌러 주세요.');
      const permission=await Notification.requestPermission();
      setAuthorizing(false);
      if(permission!=='granted'){
        setNote('기기 알림을 켜려면 알림 권한을 허용해 주세요.');return;
      }
      setNote('이 기기를 계정에 등록하고 있습니다.');
      const reg=await navigator.serviceWorker.getRegistration('/');
      if(!reg?.active){setNote('앱을 준비하고 있습니다. 잠시 후 다시 눌러 주세요.');return;}
      const manager=reg.pushManager;
      let subscription=await manager.getSubscription();
      // 로그아웃·계정 전환 후 기존 브라우저의 수신 주소를 재사용하지 않는다.
      if(subscription)await subscription.unsubscribe();
      subscription=await manager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(settings.publicKey)});
      try{
        const response=await fetch(devices,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(subscription)});
        if(!response.ok)throw new Error();
      }catch{
        await subscription.unsubscribe().catch(()=>false);
        throw new Error();
      }
      setSettings({...settings,endpointHash:await hash(subscription.endpoint)});
      setActive(true);setNote(settings.canSend?'이 기기에서 알림을 받습니다.':settings.trial?'등록을 마쳤습니다. 아래 버튼으로 이 기기에 테스트 알림을 보낼 수 있습니다.':'이 기기를 등록했습니다. 직원용 발송은 미리보기로만 동작합니다.');
    }catch{setNote('알림 설정을 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.');}
    finally{setAuthorizing(false);setBusy(false);}
  }
  if(!settings)return note?<p role="status">{note}</p>:null;
  const state=active?'켜짐':settings.endpointHash?'다시 연결 필요':'꺼짐';
  const hint=!supported?'이 환경은 푸시를 지원하지 않습니다. 아이폰은 홈 화면에 추가한 앱에서 열어 주세요.'
    :!settings.publicKey?'기기 알림을 준비하고 있습니다. 새 소식은 아래 알림함에서 확인하세요.'
    :settings.phoneTrial&&active?'등록한 휴대폰 한 대에만 보냅니다.'
    :settings.trial&&active?'아래 버튼으로 이 기기에만 테스트 알림을 보낼 수 있습니다.'
    :settings.trial?'먼저 알림을 켜고 브라우저에서 허용하면 테스트 버튼이 나타납니다.'
    :!settings.canSend?'직원용 발송은 미리보기로만 동작합니다.':'이 기기에서 결제·예약과 공지 알림을 받습니다.';
  const feedback=testId&&receipt?.id===testId
    ?receipt.requested?'이 브라우저가 테스트 알림을 받고 기기에 표시를 요청했습니다. 팝업이 보이지 않으면 기기의 알림 설정을 확인해 주세요.'
      :'이 브라우저가 테스트 알림을 받았지만 표시 요청에 실패했습니다.'
    :note||hint;
  return <section className={s.tools} aria-label="푸시 알림 설정">
    <div className={s.line}><div><strong>이 기기의 푸시 알림 · {state}</strong><p role="status">{feedback}</p></div>
      <button type="button" disabled={busy||(!settings.endpointHash&&(!supported||!settings.publicKey))}
        aria-pressed={active} onClick={()=>void toggle()}>{authorizing?'허용 대기 중':busy?'처리 중':settings.endpointHash?(active?'알림 끄기':'등록 해제'):'알림 켜기'}</button>
    </div>
    {active&&settings.phoneTrial&&<button className={s.test} type="button" disabled={busy} onClick={()=>void trial(true)}>등록한 휴대폰에 테스트 알림 1건 보내기</button>}
    {active&&settings.trial&&<button className={s.test} type="button" disabled={busy} onClick={()=>void trial()}>{settings.retry?'같은 기기로 테스트 알림 1회 재시도':'이 기기로 테스트 알림 1건 받기'}</button>}
    {settings.staff&&<><Campaign canSend={settings.canSend} configured={settings.configured}/><History/></>}
  </section>;
}

const groups={all:'Hub 연결 회원 전체',chapter:'챕터',training:'교육 신청자',person:'개인'};
const hints={all:'',chapter:'챕터명',training:'교육 일정',person:'BNI Pay 가입 이메일 또는 회원 ID'};
const pages={'/notifications':'알림센터','/orders':'내 주문','/training':'트레이닝','/library':'자료실','/store':'스토어','/':'Hub 홈'};
type Preview={recipients:number;reachable:number;devices:number;confirmation:string|null;id:string};
function Campaign({canSend,configured}:{canSend:boolean;configured:boolean}){
  const [group,setGroup]=useState<keyof typeof groups>('person');
  const [preview,setPreview]=useState<Preview|null>(null);
  const [options,setOptions]=useState<{chapters:string[];training:{id:string;label:string}[]}|null>(null);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function load(){
    try{
      const r=await fetch('/api/notifications/send',{cache:'no-store'});
      if(!r.ok)throw new Error();
      setOptions(await r.json());
    }catch{setMessage('챕터·교육 목록을 불러오지 못했습니다. 다시 열어 주세요.');}
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    const form=e.currentTarget;
    const id=preview?.id??crypto.randomUUID();
    const send=!!preview?.confirmation&&canSend;
    const body={filter:'',...Object.fromEntries(new FormData(form)),id,confirmation:send?preview.confirmation:undefined};
    setBusy(true);setMessage('');
    try{
      const r=await fetch('/api/notifications/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(!r.ok){
        if(r.status===409)setPreview(null);
        setMessage(r.status===409?'대상이 변경됐거나 확인 시간이 지났습니다. 다시 확인해 주세요.':'발송 대상을 확인할 수 없습니다. 직원 권한과 연결 상태를 확인해 주세요.');return;
      }
      const result=await r.json();
      if(result.queued){
        form.reset();setPreview(null);setGroup('person');setMessage('알림함에 등록하고 푸시 발송을 요청했습니다.');
      }else setPreview({...result,id});
    }catch{setMessage(send?'발송 결과를 확인하지 못했습니다. 그대로 다시 누르면 중복을 방지합니다.':'대상을 불러오지 못했습니다.');}
    finally{setBusy(false);}
  }
  return <details className={s.admin} onToggle={e=>{if(e.currentTarget.open&&configured)void load();}}><summary>{canSend?'직원용 알림 보내기':'직원용 알림 미리보기'}</summary>
    <p>{canSend?'알림함과 수신을 허용한 기기로 전달합니다. 문자는 보내지 않습니다.':'미리보기 전용입니다. 알림함에 등록하거나 실제 푸시를 보내지 않습니다.'}</p>
    <form onSubmit={submit} onChange={()=>{setPreview(null);setMessage('');}}>
      <fieldset disabled={busy}>
        <label>받는 사람<select name="group" value={group} onChange={e=>setGroup(e.target.value as keyof typeof groups)}>
          {Object.entries(groups).map(([v,name])=><option key={v} value={v}>{name}</option>)}</select></label>
        {group==='person'&&<label>{hints[group]}<input name="filter" required maxLength={150}/></label>}
        {(group==='chapter'||group==='training')&&<label>{hints[group]}<select name="filter" key={group} required defaultValue="">
          <option value="" disabled>{!options?'목록을 불러오는 중':group==='chapter'&&!options.chapters.length?'Hub에 연결된 회원의 챕터가 없습니다':'선택해 주세요'}</option>
          {group==='chapter'?options?.chapters.map(c=><option key={c}>{c}</option>):options?.training.map(i=><option key={i.id} value={i.id}>{i.label}</option>)}
        </select></label>}
        <label>제목<input name="title" required maxLength={80}/></label>
        <label>내용<textarea name="body" placeholder="잠금 화면에도 보이므로 개인정보를 넣지 마세요." required maxLength={500} rows={3}/></label>
        <label>알림을 누르면 열릴 화면<select name="path">{Object.entries(pages).map(([v,name])=><option key={v} value={v}>{name}</option>)}</select></label>
        {preview&&<strong role="status">알림함 {preview.recipients.toLocaleString('ko-KR')}명 · 푸시 등록 {preview.reachable.toLocaleString('ko-KR')}명 · 기기 {preview.devices.toLocaleString('ko-KR')}대{!preview.recipients?' · 대상 없음':''}</strong>}
        {preview&&!canSend&&<p role="status">대상만 확인했습니다. 알림함과 기기에 발송된 알림은 없습니다.</p>}
        <button type="submit" disabled={!configured}>{busy?'확인 중':!canSend?'대상 수 미리보기':preview?.confirmation?'확인한 대상에게 발송':'발송 대상 확인'}</button>
      </fieldset>
      <p role="status">{configured?message:'발송 대상 조회를 준비하고 있습니다.'}</p>
    </form>
  </details>;
}

type Entry={id:string;sent_at:string;segment:string;title:string;body:string;recipients:number;devices:number;accepted:number;waiting:number;issues:number;read_count:number};
function History(){
  const [items,setItems]=useState<Entry[]|null>(null);
  const [error,setError]=useState(false);
  async function load(){
    setError(false);
    try{
      const r=await fetch('/api/notifications/send?history=1',{cache:'no-store'});
      if(!r.ok)throw new Error();
      setItems((await r.json()).items);
    }catch{setError(true);}
  }
  return <details className={s.admin} onToggle={e=>{if(e.currentTarget.open)void load();}}>
    <summary>직원용 발송 내역</summary>
    <div className={s.line}><p>최근 30건 · 접수는 푸시 서비스 기준, 읽음은 알림함 기준입니다.</p><button type="button" onClick={()=>void load()}>새로고침</button></div>
    {error?<p>발송 내역을 불러오지 못했습니다.</p>:items?.length===0?<p>아직 발송한 알림이 없습니다.</p>:items?.map(i=>
      <article key={i.id}>
        <p>{new Date(i.sent_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} · {Object.entries(groups).find(([k])=>k===i.segment)?.[1]||'본인 테스트'}</p>
        <strong>{i.title}</strong><p>{i.body}</p>
        <p>알림함 {i.recipients}명 · 읽음 {i.read_count}명</p>
        <p>기기 {i.devices}대 · 접수 {i.accepted} · 대기 {i.waiting} · 미발송 및 확인 필요 {i.issues}</p>
      </article>)}
  </details>;
}
