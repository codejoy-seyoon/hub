'use client';
import dynamic from 'next/dynamic';
import {useState,useRef,useEffect} from 'react';
import type {NewsAction,NewsPost} from '@/lib/training/news';
import {UploadPanel,type Upload} from '../schedule/EditorTools';

const GuideEditor=dynamic(()=>import('../schedule/GuideEditor'),{ssr:false,loading:()=> <p>편집기를 여는 중…</p>});
type Props={
  post?:NewsPost;author:string;canChooseMembers:boolean;admin:boolean;busy:boolean;message:string;error:(text:string)=>void;close:()=>void;
  submit:(action:NewsAction,files:Upload[])=>Promise<boolean>;
};
export function NewsComposer({post,author,canChooseMembers,admin,busy,message,error,close,submit}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [cat,setCat]=useState<NewsPost['cat']>(post?.cat??(admin?'공지':'자유'));
  const [kept,setKept]=useState(post?.attachments??[]);
  const heading=post?'교육 소식 수정':'교육 소식 글쓰기';
  const [body,setBody]=useState<{description:string;rich?:string}>({description:post?.body??'',rich:post?.rich});
  const [files,setFiles]=useState<Upload[]>([]);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const [secret,setSecret]=useState(false);
  const [audience,setAudience]=useState<'author'|'members'>('author');
  const isPublic=cat==='공지'||cat==='이벤트';
  function cancel(){
    if(busy)return;
    const title=dialog.current?.querySelector<HTMLInputElement>('input[name=title]')?.value??'';
    if((files.length||kept.length!==(post?.attachments?.length??0)||title!==(post?.title??'')||body.description!==(post?.body??'')||body.rich!==post?.rich)&&
      !window.confirm('작성 중인 글과 첨부를 취소할까요?'))return;
    close();
  }
  return <dialog className="modalbox" ref={dialog} aria-label={heading} onCancel={e=>{e.preventDefault();cancel();}}>
    <form onSubmit={async e=>{
      e.preventDefault();
      const fields=new FormData(e.currentTarget);
      const title=String(fields.get('title')??'').trim();
      if(!title)return error('제목을 입력해 주세요.');
      if(!body.description.trim()&&!files.length&&!kept.length)return error('내용을 작성하거나 이미지 또는 파일을 첨부해 주세요.');
      if(body.description.length>20000||(body.rich?.length??0)>60000)return error('본문이 너무 깁니다. 내용이나 서식을 줄여 주세요.');
      if(post){
        await submit({action:'edit',id:post.id,edition:post.edition,keep:kept.map(f=>f.id),title,body:body.description,rich:body.rich},files);
        return;
      }
      await submit({action:'create',cat,title,body:body.description,rich:body.rich,
        pinned:admin&&fields.has('pinned'),secret,audience:secret?audience:undefined},files);
    }}>
      <header className="compose-title">
        <h2>{heading}</h2><span>글쓴이 <strong>{post?.author??author}</strong>{post&&<>　수정자 <strong>{author}</strong></>}</span>
      </header>
      <div className="compose-fields" inert={busy}>
        <div className="compose-subject">
          <select disabled={!!post} aria-label="글 구분" className="inp" value={cat} onChange={e=>setCat(e.target.value as NewsPost['cat'])}>
            {admin&&<><option>공지</option><option>이벤트</option></>}
            <option value="자유">자유게시판</option><option value="Q&A">질문과 답변</option>
          </select>
          <input name="title" defaultValue={post?.title} className="inp" placeholder="제목" aria-label="제목" maxLength={160} required/>
        </div>
        <GuideEditor news value={body} change={next=>setBody(current=>({...current,...next}))}/>
        <UploadPanel news kept={kept} record={post?.id} remove={id=>setKept(list=>list.filter(f=>f.id!==id))} files={files} update={setFiles} error={error}/>
        <div className="compose-options">
          {post?<span>{post.hidden?'감춘 글 · 작성자와 관리자만 열람':post.authorOnly?'비밀글 · 작성자와 직원만 열람':post.secret?'비밀글 · 멤버십 회원 전용':isPublic?'전체 공개':'멤버 공개'} · 공개 범위는 유지됩니다.</span>:
            <div className="compose-access">
              <label><input type="checkbox" name="secret" checked={secret} onChange={e=>setSecret(e.target.checked)}/>
                비밀글{!secret||!canChooseMembers?(audience==='author'?' · 작성자와 직원만 열람':' · 멤버십 회원 전용'):''}
              </label>
              {secret&&canChooseMembers&&<select className="inp" aria-label="비밀글 열람 범위" value={audience}
                onChange={e=>setAudience(e.target.value==='members'?'members':'author')}>
                <option value="author">작성자와 직원만 열람</option>
                <option value="members">멤버십 회원 전용</option>
              </select>}
              {!secret&&<small>{isPublic?'로그인하지 않은 방문자도 읽을 수 있습니다.':'일반 멤버에게 공개됩니다.'}</small>}
            </div>}
          {!post&&admin&&<label><input type="checkbox" name="pinned"/> 상단 고정</label>}
        </div>
      </div>
      <div className="compose-footer">
        {message&&<p role="alert">{message}</p>}
        <button className="btn-line" disabled={busy} type="button" onClick={cancel}>취소</button>
        <button className="btn-red" disabled={busy}>{busy?'저장 중…':post?'수정 저장':'등록'}</button>
      </div>
    </form>
  </dialog>;
}
