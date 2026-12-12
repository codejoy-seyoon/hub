'use client';
import {useEffect,useRef,useState} from 'react';
import {categories,documentTypes,attachmentUrl,fileIssue,maxBytes,type Attachment,type EventFields,type Draft} from '@/lib/training/calendar';
import s from './editor.module.css';

export type Upload={file:File;image:boolean};

export function CoursePicker({value,select}:{value:EventFields['course'];select:(v:EventFields['course'])=>void}){
  const [open,setOpen]=useState(false);
  const toggle=useRef<HTMLButtonElement>(null);
  return <div className={s.category} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}
    onKeyDown={e=>{if(open&&e.key==='Escape'){e.preventDefault();setOpen(false);toggle.current?.focus();}}}>
    <span>교육 과정</span>
    <button type="button" ref={toggle} aria-label={'교육 과정 선택, '+value} aria-expanded={open} onClick={()=>setOpen(!open)}>
      <i className={categories.find(c=>c.name===value)?.color}/>{value}<span>▾</span>
    </button>
    {open&&<div className={s.choices} role="group" aria-label="과정 종류">
      {categories.map(c=><button type="button" key={c.name} aria-pressed={c.name===value}
        onMouseDown={e=>e.preventDefault()} onClick={()=>{select(c.name);setOpen(false);toggle.current?.focus();}}>
        <span>{c.name===value?'✓':''}</span><i className={c.color}/>{c.name}
      </button>)}
    </div>}
  </div>;
}
function Preview({file}:{file:File}){
  const [src,setSrc]=useState('');
  useEffect(()=>{const url=URL.createObjectURL(file);setSrc(url);return ()=>URL.revokeObjectURL(url);},[file]);
  return src?<img src={src} alt={file.name}/>:null;
}
export function UploadPanel({kept,files,remove,update,error,record,draft,news=false}:{
  kept:Attachment[];files:Upload[];remove:(id:string)=>void;update:(list:Upload[])=>void;error:(message:string)=>void;
  record?:string;draft?:boolean;news?:boolean;
}){
  const photo=useRef<HTMLInputElement>(null);
  const doc=useRef<HTMLInputElement>(null);
  function add(input:HTMLInputElement,image:boolean){
    const selected=Array.from(input.files??[]);
    input.value='';
    for(const file of selected){
      const issue=fileIssue(file.name,file.size,image);
      if(issue)return error(issue);
    }
    const next=[...files,...selected.map(file=>({file,image}))];
    if(kept.length+next.length>5||[...kept,...next.map(f=>f.file)].reduce((total,f)=>total+f.size,0)>maxBytes)
      return error('첨부는 총 5개, 합계 20MB까지 가능합니다.');
    error('');update(next);
  }
  return <div className={s.uploads}>
    <div className={s.attach}>
      <button type="button" onClick={()=>photo.current?.click()}>＋ 이미지 추가</button>
      <button type="button" onClick={()=>doc.current?.click()}>＋ 파일 첨부</button>
      <small>총 {files.length+kept.length}/5개 · 합계 20MB</small>
    </div>
    <input hidden type="file" ref={photo} accept=".png,.jpg,.jpeg,.webp,.gif" multiple onChange={e=>add(e.currentTarget,true)}/>
    <input hidden type="file" ref={doc} accept={documentTypes.map(ext=>'.'+ext).join(',')} multiple onChange={e=>add(e.currentTarget,false)}/>
    <small>{news?'이미지는 글을 볼 수 있는 사람에게만 보입니다. 파일은 그중 로그인한 멤버만 내려받을 수 있습니다.':'등록하면 이미지는 모두에게 보이고, 파일은 로그인한 멤버만 내려받을 수 있습니다.'}</small>
    {kept.map(f=><div key={f.id} className={s.file}>
      {record&&f.image&&<img src={news?'/api/training/news/file?post='+record+'&file='+f.id:attachmentUrl(record,f.id,draft)} alt={f.name}/>}
      <span>{f.image?(news?'이미지':'공개 이미지'):'멤버 파일'} · {f.name}</span>
      <button type="button" aria-label={f.name+' 첨부 취소'} onClick={()=>remove(f.id)}>삭제</button>
    </div>)}
    {files.map(({file,image},i)=><div key={file.name+i} className={s.file}>
      {image&&<Preview file={file}/>}<span>{image?(news?'이미지':'공개 이미지'):'멤버 파일'} · {file.name}</span>
      <button type="button" aria-label={file.name+' 첨부 취소'} onClick={()=>update(files.filter((_,j)=>j!==i))}>삭제</button>
    </div>)}
  </div>;
}

export function DraftList({binding,open,close}:{binding:string;open:(d:Draft)=>void;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [list,setList]=useState<Draft[]>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const endpoint='/api/training/schedule?draft=1';
  useEffect(()=>{
    const el=dialog.current!;el.showModal();
    const controller=new AbortController();
    fetch(endpoint,{cache:'no-store',signal:controller.signal,headers:{'X-Calendar-Account':binding}})
      .then(async r=>{if(!r.ok)throw new Error();setList(await r.json());})
      .catch(()=>{if(!controller.signal.aborted)setError('임시저장 목록을 불러오지 못했습니다. 다시 열어 주세요.');});
    return ()=>{controller.abort();el.close();};
  },[binding]);
  async function discard(d:Draft){
    if(!window.confirm('이 임시저장본만 삭제할까요? 등록된 일정은 그대로 유지됩니다.'))return;
    setBusy(true);setError('');
    try{
      const res=await fetch(endpoint,{method:'DELETE',headers:{'X-Calendar-Account':binding,'Content-Type':'application/json'},
        body:JSON.stringify({id:d.id,revision:d.revision})});
      if(!res.ok)throw new Error();
      setList(current=>current?.filter(row=>row.id!==d.id));
    }catch{setError('삭제하지 못했습니다. 목록을 다시 열어 주세요.');}
    finally{setBusy(false);}
  }
  return <dialog className={s.dialog} ref={dialog} onCancel={close} aria-label="내 임시저장">
    <form onSubmit={e=>e.preventDefault()}>
      <div className={s.top}><h2>내 임시저장</h2><button type="button" onClick={close} aria-label="닫기">×</button></div>
      <div className={s.fields}>
        {error&&<p role="alert">{error}</p>}
        {!list&&!error?'불러오는 중…':list?.length===0?'임시저장한 일정이 없습니다.':list?.map(d=>
          <div key={d.id} className={s.file}>
            <button type="button" disabled={busy} onClick={()=>open(d)}>
              <small>{d.content.target?'수정 중':'신규'} · {d.content.date||'날짜 미정'} {d.content.start}</small>
              <br/>{d.content.title||'제목 없는 일정'}
            </button>
            <button disabled={busy} type="button" onClick={()=>discard(d)}>삭제</button>
          </div>)}
      </div>
    </form>
  </dialog>;
}
