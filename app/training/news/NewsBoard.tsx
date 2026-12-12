'use client';

import Link from 'next/link';
import {TrainingFilters} from '@/components/training/TrainingFilters';
import {NewsComposer} from './NewsComposer';
import {GuideView} from '../schedule/GuideView';
import type {Upload} from '../schedule/EditorTools';
import {useState,useEffect} from 'react';
import type {NewsAction,NewsPost} from '@/lib/training/news';

const labels={all:'전체',공지:'공지',이벤트:'이벤트',자유:'자유게시판','Q&A':'질문과 답변',hidden:'감춘 글'};
const fmt=(date:string)=>date.replaceAll('-','.');
type Props={author?:string;member:boolean;master:boolean;admin:boolean;binding:string|null;posts:NewsPost[];error:boolean};

export function NewsBoard({author,member,master,admin,binding,posts:initial,error}:Props){
  const [posts,setPosts]=useState(initial);
  const [filter,setFilter]=useState('all');
  const [query,setQuery]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState(error?'교육 소식을 불러오지 못했습니다. 다시 열어 주세요.':'');
  const [selected,select]=useState('');
  const [comment,setComment]=useState('');
  const [editingComment,setEditingComment]=useState('');
  const [writing,setWriting]=useState(false);
  const opened=posts.find(p=>p.id===selected);
  const list=posts.filter(p=>(filter==='hidden'?p.hidden:!p.hidden&&(filter==='all'||p.cat===filter))&&
    (p.title+' '+p.body).toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{setPosts(initial);},[initial]);
  async function submit(input:NewsAction,uploads:Upload[]=[]){
    if(busy||!binding)return false;
    setBusy(true);setMessage('');
    try{
      const headers=new Headers({'X-News-Account':binding});
      let body:string|FormData=JSON.stringify(input);
      if(uploads.length){
        const form=new FormData();
        form.set('payload',body);
        for(const {file,image} of uploads)form.append(image?'image':'file',file);
        body=form;
      }else headers.set('Content-Type','application/json');
      const response=await fetch('/api/training/news',{method:'POST',headers,body});
      const data=await response.json();
      if(!response.ok){
        if(input.action==='view'&&response.status===403){
          setPosts(all=>all.filter(p=>p.id!==input.id));
          setMessage('현재 열람할 수 없는 글입니다. 로그인 상태와 열람 권한을 확인해 주세요.');
        }else setMessage(data.error||'저장하지 못했습니다.');
        return false;
      }
      setPosts(all=>{
        const next=all.filter(post=>post.id!==('id' in input?input.id:data?.id));
        if(data)next.push(data);
        return next.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.date.localeCompare(a.date));
      });
      if(input.action==='edit'){setWriting(false);setMessage('수정했습니다.');}
      if(input.action==='create'){setWriting(false);select(data.id);setFilter('all');setQuery('');setComment('');window.scrollTo({top:0});}
      if(['delete','hide','show'].includes(input.action)){
        select('');setFilter('all');setMessage(input.action==='delete'?'글을 삭제했습니다.':input.action==='hide'?'감춘 글에서 다시 공개할 수 있습니다.':'다시 공개했습니다.');
      }
      return true;
    }catch{setMessage('저장 결과를 확인하지 못했습니다. 연결을 확인해 주세요.');return false;}
    finally{setBusy(false);}
  }
  async function open(p:NewsPost){
    if(busy)return;
    setComment('');setEditingComment('');setMessage('');
    if(binding&&!(await submit({action:'view',id:p.id})))return;
    select(p.id);
    window.scrollTo({top:0,behavior:'smooth'});
  }
  const status=message&&<p role="status" className="news-status">{message}</p>;
  const composer=binding&&writing&&<NewsComposer post={opened} admin={admin} canChooseMembers={member||admin} author={author??'멤버'} submit={submit} busy={busy}
    message={message} error={setMessage} close={()=>{setMessage('');setWriting(false);}}/>;
  if(opened){
    const p=opened,id=p.id;
    return <article className="news-detail">
      <div className="news-tools"><button className="btn-line" onClick={()=>select('')}>← 목록</button>
        {p.canEdit&&<button disabled={busy} className="btn-line" onClick={()=>{setMessage('');setWriting(true);}}>수정</button>}
        {p.canManage&&<>
          <button disabled={busy} className="btn-line" onClick={()=>submit({action:p.pinned?'unpin':'pin',id})}>{p.pinned?'고정 해제':'상단 고정'}</button>
          <button disabled={busy} className="btn-line" onClick={()=>submit({action:p.hidden?'show':'hide',id})}>{p.hidden?'다시 공개':'감추기'}</button>
          <button disabled={busy} className="btn-line danger" onClick={()=>{if(confirm('이 글과 댓글을 삭제할까요? 다시 공개하려면 감추기를 사용하세요.'))void submit({action:'delete',id});}}>삭제</button>
        </>}
      </div>
      {composer}
      {!writing&&status}
      <p className="news-cat">{labels[p.cat]} {p.hidden?'· 감춘 글':''} {p.authorOnly?'· 비밀글 (작성자와 직원만 열람)':p.secret?'· 비밀글 (멤버십 회원 전용)':''}</p>
      {p.readOnly&&<p className="news-status">관리자가 감춘 글입니다. 작성자와 관리자만 볼 수 있습니다.</p>}
      <h2>{p.title}</h2><p className="news-meta">{p.author}　·　{fmt(p.date)}　·　조회 {p.views}{p.editedBy&&<>　·　수정 {p.editedBy}</>}</p>
      <div className="news-content">{p.rich?<GuideView rich={p.rich}/>:p.body}
        {p.attachments?.map(file=>{
          const url='/api/training/news/file?post='+id+'&file='+file.id;
          if(file.image)return <img className="news-image" key={file.id} src={url} alt={file.name}/>;
          return binding?<a className="news-file" key={file.id} href={url} download={file.name}>{file.name}<b>내려받기 ↓</b></a>:
            <Link className="news-file" key={file.id} href="/member?to=news">{file.name}<b>로그인 후 내려받기</b></Link>;
        })}
      </div>
      {binding?<>{!p.readOnly&&<button disabled={busy} className="btn-line" aria-pressed={p.liked} onClick={()=>submit({action:'like',id})}>{p.liked?'♥':'♡'} 좋아요 {p.likes}</button>}
        <h3>댓글 {p.comments.length}</h3>
        {p.comments.map(c=><div className="cmt" key={c.id}>
          <div><b>{c.author}</b>　{fmt(c.date)}{c.hidden?' · 감춘 댓글':''}{c.editedBy&&' · 수정 '+c.editedBy}
            {editingComment===c.id?<form className="news-reply" onSubmit={async e=>{
              e.preventDefault();
              const text=String(new FormData(e.currentTarget).get('text')??'').trim();
              if(text&&await submit({action:'editComment',id,commentId:c.id,text,edition:c.edition??0}))setEditingComment('');
            }}>
              <textarea className="inp" name="text" aria-label="댓글 수정" defaultValue={c.text} maxLength={2000} required/>
              <button disabled={busy} type="button" className="btn-line" onClick={()=>setEditingComment('')}>취소</button>
              <button disabled={busy} className="btn-red">수정 저장</button>
            </form>:<p>{c.text}</p>}
          </div>
          {editingComment!==c.id&&<div className="cmt-controls">
            {c.canEdit&&<button disabled={busy} onClick={()=>setEditingComment(c.id)}>수정</button>}
            {c.canManage&&<>
              <button disabled={busy} onClick={()=>submit({action:c.hidden?'showComment':'hideComment',id,commentId:c.id})}>{c.hidden?'다시 공개':'감추기'}</button>
              <button disabled={busy} className="danger" onClick={()=>{if(confirm('댓글을 삭제할까요?'))void submit({action:'removeComment',id,commentId:c.id});}}>삭제</button>
            </>}
          </div>}
        </div>)}
        {!p.readOnly&&<form className="news-reply" onSubmit={async e=>{e.preventDefault();if(comment.trim()&&await submit({action:'comment',id,text:comment}))setComment('');}}>
          <textarea aria-label="댓글" placeholder="댓글을 남겨 주세요." className="inp" required maxLength={2000} value={comment} onChange={e=>setComment(e.target.value)}/>
          <button disabled={busy} className="btn-red">댓글 등록</button>
        </form>}
      </>:<Link className="btn-line" href="/member?to=news">멤버 로그인</Link>}
    </article>;
  }
  const hiddenCount=posts.filter(p=>p.hidden).length;
  const options=Object.entries(labels).flatMap(([key,name])=>{
    if(!binding&&['자유','Q&A'].includes(key))return [];
    if(key!=='hidden')return [{key,name}];
    if(!admin&&!hiddenCount)return [];
    return [{key,name:(admin?name:'내 감춘 글')+' '+hiddenCount}];
  });
  return <>
    <TrainingFilters label="교육 소식 선택" options={options} value={filter} onSelect={setFilter}/>
    <div className="news-tools news-actions">
      {master&&<span className="master-label">마스터</span>}
      <input className="inp" type="search" placeholder="제목·내용 검색" aria-label="제목·내용 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
      {binding?<button disabled={busy} className="btn-red" onClick={()=>{setMessage('');setWriting(true);}}>글쓰기</button>:
        <Link className="btn-red" href="/member?to=news">멤버 로그인</Link>}
    </div>
    {!writing&&status}
    <table className="board" aria-busy={busy}>
      <thead><tr><th>구분</th><th>제목</th><th className="hidden sm:table-cell">글쓴이</th><th className="hidden sm:table-cell">날짜</th><th className="hidden sm:table-cell">조회</th></tr></thead>
      <tbody>{list.map(p=><tr key={p.id} className={'row '+(p.pinned?'pin':'')} onClick={()=>open(p)}>
        <td>{p.cat}</td><td className="ttl"><button disabled={busy}>{p.hidden?'[감춤] ':p.pinned?'[고정] ':''}{p.authorOnly?'[비밀] ':p.secret?'[멤버십 전용] ':''}{p.title}{p.comments.length?' ['+p.comments.length+']':''}</button><small className="sm:hidden block">{p.author} · {fmt(p.date)}</small></td>
        <td className="hidden sm:table-cell">{p.author}</td><td className="hidden sm:table-cell">{fmt(p.date)}</td><td className="hidden sm:table-cell">{p.views}</td>
      </tr>)}</tbody>
    </table>
    {!list.length&&!error&&<p className="news-empty">{query?'검색 결과가 없습니다.':filter==='hidden'?'감춘 글이 없습니다.':'아직 등록된 글이 없습니다.'}</p>}
    {composer}
  </>;
}
