'use client';

import Link from 'next/link';
import {useRef,useState,useEffect} from 'react';
import type {NewsAction,NewsPost} from '@/lib/training/news';

const labels={all:'전체',공지:'공지',이벤트:'이벤트',자유:'자유게시판','Q&A':'질문과 답변',hidden:'감춘 글'};
const fmt=(date:string)=>date.replaceAll('-','.');
type Props={admin:boolean;binding:string|null;posts:NewsPost[];error:boolean};

export function NewsBoard({admin,binding,posts:initial,error}:Props){
  const [posts,setPosts]=useState(initial);
  const [filter,setFilter]=useState('all');
  const [query,setQuery]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState(error?'교육 소식을 불러오지 못했습니다. 다시 열어 주세요.':'');
  const [selected,select]=useState('');
  const [comment,setComment]=useState('');
  const form=useRef<HTMLDialogElement>(null);
  const [cat,setCat]=useState<NewsPost['cat']>(admin?'공지':'자유');
  const opened=posts.find(p=>p.id===selected);
  const categories=(['공지','이벤트','자유','Q&A'] as const).filter(c=>admin||c==='자유'||c==='Q&A');
  const list=posts.filter(p=>(filter==='hidden'?p.hidden:!p.hidden&&(filter==='all'||p.cat===filter))&&
    (p.title+' '+p.body).toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{setPosts(initial);},[initial]);
  async function submit(input:NewsAction){
    if(busy||!binding)return false;
    setBusy(true);setMessage('');
    try{
      const response=await fetch('/api/training/news',{method:'POST',headers:{'Content-Type':'application/json','X-News-Account':binding},body:JSON.stringify(input)});
      const data=await response.json();
      if(!response.ok){setMessage(data.error||'저장하지 못했습니다.');return false;}
      setPosts(all=>{
        const next=all.filter(post=>post.id!==('id' in input?input.id:data?.id));
        if(data)next.push(data);
        return next.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.date.localeCompare(a.date));
      });
      if(input.action==='create'){select(data.id);setFilter('all');setQuery('');}
      if(['delete','hide','show'].includes(input.action)){
        select('');setFilter('all');setMessage(input.action==='delete'?'글을 삭제했습니다.':input.action==='hide'?'감춘 글에서 다시 공개할 수 있습니다.':'다시 공개했습니다.');
      }
      return true;
    }catch{setMessage('저장 결과를 확인하지 못했습니다. 연결을 확인해 주세요.');return false;}
    finally{setBusy(false);}
  }
  function open(p:NewsPost){
    select(p.id);setComment('');setMessage('');
    if(binding)void submit({action:'view',id:p.id});
    window.scrollTo({top:0,behavior:'smooth'});
  }
  const status=message&&<p role="status" className="news-status">{message}</p>;
  if(opened){
    const p=opened,id=p.id;
    return <article className="news-detail">
      <div className="news-tools"><button className="btn-line" onClick={()=>select('')}>← 목록</button>
        {admin&&<>
          <button disabled={busy} className="btn-line" onClick={()=>submit({action:p.pinned?'unpin':'pin',id})}>{p.pinned?'고정 해제':'상단 고정'}</button>
          <button disabled={busy} className="btn-line" onClick={()=>submit({action:p.hidden?'show':'hide',id})}>{p.hidden?'다시 공개':'감추기'}</button>
          <button disabled={busy} className="btn-line danger" onClick={()=>{if(confirm('이 글과 댓글을 삭제할까요? 다시 공개하려면 감추기를 사용하세요.'))void submit({action:'delete',id});}}>삭제</button>
        </>}
      </div>
      {status}
      <p className="news-cat">{labels[p.cat]} {p.hidden?'· 감춘 글':p.secret?'· 비밀글':''}</p>
      <h2>{p.title}</h2><p className="news-meta">{p.author}　·　{fmt(p.date)}　·　조회 {p.views}</p>
      <div className="news-content">{p.body}</div>
      {binding?<><button disabled={busy} className="btn-line" aria-pressed={p.liked} onClick={()=>submit({action:'like',id})}>{p.liked?'♥':'♡'} 좋아요 {p.likes}</button>
        <h3>댓글 {p.comments.length}</h3>
        {p.comments.map(c=><div className="cmt" key={c.id}>
          <div><b>{c.author}</b>　{fmt(c.date)}<p>{c.text}</p></div>
          {admin&&<button disabled={busy} className="danger" onClick={()=>{if(confirm('댓글을 삭제할까요?'))void submit({action:'removeComment',id,commentId:c.id});}}>삭제</button>}
        </div>)}
        <form className="news-reply" onSubmit={async e=>{e.preventDefault();if(comment.trim()&&await submit({action:'comment',id,text:comment}))setComment('');}}>
          <textarea aria-label="댓글" placeholder="댓글을 남겨 주세요." className="inp" required maxLength={2000} value={comment} onChange={e=>setComment(e.target.value)}/>
          <button disabled={busy} className="btn-red">댓글 등록</button>
        </form>
      </>:<Link className="btn-line" href="/member?to=news">멤버 로그인</Link>}
    </article>;
  }
  return <>
    <div className="news-tools">
      <div className="news-tabs">{Object.entries(labels).map(([k,name])=>{
        if((k==='hidden'&&!admin)||(!binding&&['자유','Q&A'].includes(k)))return null;
        return <button key={k} className={'tab '+(k===filter?'on':'')} aria-pressed={k===filter} onClick={()=>setFilter(k)}>{name}{k==='hidden'?' '+posts.filter(p=>p.hidden).length:''}</button>;
      })}</div>
      <input className="inp" type="search" placeholder="제목·내용 검색" aria-label="제목·내용 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
      {binding?<button className="btn-red" onClick={()=>{setMessage('');setCat(admin?'공지':'자유');form.current?.showModal();}}>글쓰기</button>:
        <Link className="btn-red" href="/member?to=news">멤버 로그인</Link>}
    </div>
    {status}
    <table className="board">
      <thead><tr><th>구분</th><th>제목</th><th className="hidden sm:table-cell">작성자</th><th className="hidden sm:table-cell">날짜</th><th className="hidden sm:table-cell">조회</th></tr></thead>
      <tbody>{list.map(p=><tr key={p.id} className={'row '+(p.pinned?'pin':'')} onClick={()=>open(p)}>
        <td>{p.cat}</td><td className="ttl"><button>{p.hidden?'[감춤] ':p.pinned?'[고정] ':''}{p.secret?'[비밀] ':''}{p.title}{p.comments.length?' ['+p.comments.length+']':''}</button></td>
        <td className="hidden sm:table-cell">{p.author}</td><td className="hidden sm:table-cell">{fmt(p.date)}</td><td className="hidden sm:table-cell">{p.views}</td>
      </tr>)}</tbody>
    </table>
    {!list.length&&!error&&<p className="news-empty">{query?'검색 결과가 없습니다.':filter==='hidden'?'감춘 글이 없습니다.':'아직 등록된 글이 없습니다.'}</p>}
    {binding&&<dialog className="modalbox" ref={form} aria-label="교육 소식 글쓰기" onCancel={e=>{if(busy)e.preventDefault();}}>
      <form onSubmit={async e=>{
        e.preventDefault();const el=e.currentTarget;
        const fields=new FormData(el);
        if(await submit({action:'create',cat,title:String(fields.get('title')),body:String(fields.get('body')),
          pinned:admin&&fields.has('pinned'),secret:fields.has('secret')})){form.current?.close();el.reset();}
      }}>
        <h2>교육 소식 글쓰기</h2>
        <select aria-label="글 구분" className="inp" value={cat} onChange={e=>setCat(e.target.value as NewsPost['cat'])}>
          {categories.map(c=><option key={c} value={c}>{labels[c]}</option>)}
        </select>
        <input name="title" className="inp" placeholder="제목" aria-label="제목" maxLength={160} required/>
        <textarea className="inp" rows={8} name="body" aria-label="내용" placeholder="내용을 입력하세요." required maxLength={20000}/>
        {cat==='공지'||cat==='이벤트'?<p>로그인하지 않은 방문자도 읽을 수 있습니다.</p>:
          <label><input type="checkbox" name="secret"/> 비밀글 · 작성자와 직원만 열람</label>}
        {admin&&<label><input type="checkbox" name="pinned"/> 상단 고정</label>}
        {status}
        <div className="news-tools"><button className="btn-line" disabled={busy} type="button" onClick={()=>{form.current?.close();setMessage('');}}>취소</button>
          <button className="btn-red" disabled={busy}>{busy?'저장 중…':'등록'}</button></div>
      </form>
    </dialog>}
  </>;
}
