'use client';
import dynamic from 'next/dynamic';
import {useState,useRef,useEffect} from 'react';
import type {NewsAction,NewsPost} from '@/lib/training/news';
import {UploadPanel,type Upload} from '../schedule/EditorTools';

const GuideEditor=dynamic(()=>import('../schedule/GuideEditor'),{ssr:false,loading:()=> <p>편집기를 여는 중…</p>});
type Props={
  author:string;admin:boolean;busy:boolean;message:string;error:(text:string)=>void;close:()=>void;
  submit:(action:NewsAction,files:Upload[])=>Promise<boolean>;
};
export function NewsComposer({author,admin,busy,message,error,close,submit}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [cat,setCat]=useState<NewsPost['cat']>(admin?'공지':'자유');
  const [body,setBody]=useState<{description:string;rich?:string}>({description:''});
  const [files,setFiles]=useState<Upload[]>([]);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const isPublic=cat==='공지'||cat==='이벤트';
  function cancel(){
    if(busy)return;
    if((files.length||body.description.trim()||dialog.current?.querySelector('input[name=title]')?.matches(':valid'))&&
      !window.confirm('작성 중인 글과 첨부를 취소할까요?'))return;
    close();
  }
  return <dialog className="modalbox" ref={dialog} aria-label="교육 소식 글쓰기" onCancel={e=>{e.preventDefault();cancel();}}>
    <form onSubmit={async e=>{
      e.preventDefault();
      const fields=new FormData(e.currentTarget);
      const title=String(fields.get('title')??'').trim();
      if(!title)return error('제목을 입력해 주세요.');
      if(!body.description.trim()&&!files.length)return error('내용을 작성하거나 이미지 또는 파일을 첨부해 주세요.');
      if(body.description.length>20000||(body.rich?.length??0)>60000)return error('본문이 너무 깁니다. 내용이나 서식을 줄여 주세요.');
      await submit({action:'create',cat,title,body:body.description,rich:body.rich,
        pinned:admin&&fields.has('pinned'),secret:!isPublic&&fields.has('secret')},files);
    }}>
      <header className="compose-title">
        <h2>교육 소식 글쓰기</h2><span>글쓴이 <strong>{author}</strong></span>
      </header>
      <div className="compose-fields" inert={busy}>
        <div className="compose-subject">
          <select aria-label="글 구분" className="inp" value={cat} onChange={e=>setCat(e.target.value as NewsPost['cat'])}>
            {admin&&<><option>공지</option><option>이벤트</option></>}
            <option value="자유">자유게시판</option><option value="Q&A">질문과 답변</option>
          </select>
          <input name="title" className="inp" placeholder="제목" aria-label="제목" maxLength={160} required/>
        </div>
        <GuideEditor news value={body} change={next=>setBody(current=>({...current,...next}))}/>
        <UploadPanel news kept={[]} remove={()=>{}} files={files} update={setFiles} error={error}/>
        <div className="compose-options">
          {isPublic?<span>로그인하지 않은 방문자도 읽을 수 있습니다.</span>:
            <label><input type="checkbox" name="secret"/> 비밀글 · 작성자와 직원만 열람</label>}
          {admin&&<label><input type="checkbox" name="pinned"/> 상단 고정</label>}
        </div>
      </div>
      <div className="compose-footer">
        {message&&<p role="alert">{message}</p>}
        <button className="btn-line" disabled={busy} type="button" onClick={cancel}>취소</button>
        <button className="btn-red" disabled={busy}>{busy?'저장 중…':'등록'}</button>
      </div>
    </form>
  </dialog>;
}
