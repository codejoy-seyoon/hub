'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { channels, channelById, filterPosts, labelFor, postError, seedState, spaces, type Attachment, type Block, type LibraryPost, type LibraryState, type Space } from '@/lib/library/model';
import { readLibrary, writeLibrary } from '@/lib/library/storage';
import s from './LibraryWorkspace.module.css';
import { canViewChannel, libraryAudience } from '@/lib/library/model';
import { loadShared, saveShared } from '@/lib/library/client';
import LibraryRoleGate from './LibraryRoleGate';

function Icon({ name }: { name: string }) { return <span className={`material-symbols-outlined ${s.icon}`} aria-hidden="true">{name}</span>; }
function shortDate(value: string) { return new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul' }).format(new Date(value)); }
function fileSize(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
const downloadHref=(post:string,id:string)=>'/api/library?post='+encodeURIComponent(post)+'&file='+encodeURIComponent(id);
function AttachmentLink({ file, post }: { file: Attachment; post:string }) {
  const [url, setUrl] = useState('');
  useEffect(() => { if(!file.blob)return; const objectUrl = URL.createObjectURL(file.blob); setUrl(objectUrl); return () => URL.revokeObjectURL(objectUrl); }, [file.blob]);
  return <div className={s.attachment}>
    {url && ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) &&
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={file.name} className={s.attachedImage} />}
    <a href={file.blob ? url||undefined : downloadHref(post,file.id)} download={file.name}><Icon name="description" /><span><strong>{file.name}</strong><small>{fileSize(file.size)}</small></span><Icon name="download" /></a>
  </div>;
}

type WorkspaceProps = {
  testing?:boolean; binding?:string; trial?:boolean; preview?:boolean; memberName?:string; initialChannel?:string; verifiedChannel?:string; lockedChannel?:string;
};
export default function LibraryWorkspace({ preview = false, binding, trial, testing, memberName, initialChannel, verifiedChannel, lockedChannel }:WorkspaceProps) {
  const remote=preview?undefined:binding;
  const [refresh,setRefresh]=useState(0);
  const [workspace, setWorkspace] = useState<LibraryState>(() => preview ? seedState() : { version: 1, posts: [], saved: [] });
  const [ready, setReady] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState(initialChannel??(remote?'all':'hq'));
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<LibraryPost | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tagText, setTagText] = useState('');
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [slashBlock, setSlashBlock] = useState<string | null>(null);
  const [removedBlock, setRemovedBlock] = useState<{ block: Block; index: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!preview) return;
    let alive = true;
    readLibrary().then(data => { if (alive && data) setWorkspace(data); }).catch(reason => {
      if (alive) { setStorageBlocked(true); setError(reason instanceof Error ? reason.message : '이 브라우저에서 저장소를 사용할 수 없습니다.'); }
    }).finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [preview]);
  useEffect(()=>{
    if(!remote)return;
    const controller=new AbortController();
    loadShared(remote,controller.signal).then(posts=>{
      if(!controller.signal.aborted){ setWorkspace({version:1,posts,saved:[]}); setReady(true); }
    }).catch(reason=>{
      if(!controller.signal.aborted){setStorageBlocked(true);setError(reason instanceof Error?reason.message:'자료를 불러올 수 없습니다.');}
    });
    return ()=>controller.abort();
  },[remote,refresh]);
  const open = !!selected || !!editing;
  useEffect(() => {
    const panel = dialog.current;
    if (open && panel && !panel.open) panel.showModal();
    if (!open && panel?.open) panel.close();
  }, [open]);
  const visiblePosts = useMemo(() => preview ? workspace.posts : workspace.posts.filter(post=>{
    const item=channelById(post.channel);
    return item && canViewChannel(item,verifiedChannel);
  }), [preview,workspace.posts,verifiedChannel]);
  const current = visiblePosts.find(post => post.id === selected);
  const listing = useMemo(() => filterPosts(visiblePosts, filter, query, workspace.saved, source), [visiblePosts, workspace.saved, filter, query, source]);
  const channel = channelById(filter);
  const selectedSpace = (Object.keys(spaces).includes(filter) ? filter : channel?.space) as Space | undefined;
  const title = filter === 'mine' ? '내가 공유한 자료' : filter === 'all' ? '모든 자료' : filter === 'saved' ? '저장한 자료' : filter === 'drafts' ? '내 임시저장' : channel?.name || spaces[selectedSpace || 'hq'].name;
  const description = filter === 'mine' ? '내가 올린 자료의 내용과 첨부파일을 수정할 수 있어요.' : filter === 'saved' ? '다시 보고 싶은 자료를 한곳에 모아두세요.' : filter === 'drafts' ? '작성하던 내용을 이어서 정리하세요.' : selectedSpace ? spaces[selectedSpace].description : '본사 공식 자료부터 지역의 기록과 멤버의 경험까지.';
  const canWrite = (preview || !!remote) && ready && !storageBlocked && !busy;

  async function persist(next: LibraryState) {
    if (!preview || !canWrite) return false;
    setBusy(true); setError('');
    try { await writeLibrary(next); setWorkspace(next); return true; }
    catch { setError('저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요. 작성 내용은 화면에 남아 있습니다.'); return false; }
    finally { setBusy(false); }
  }
  function choose(next: string) { setFilter(next); setQuery(''); setSource('all'); setSidebarOpen(false); setMessage(''); }
  function openPost(post: LibraryPost) { setSelected(post.id); setEditing(post.draft ? structuredClone(post) : null); setTagText(post.tags.join(', ')); setDirty(false); setComment(''); setError(''); setMessage(''); setRemovedBlock(null); }
  function startEdit(post: LibraryPost) {
    if(!canWrite||(!preview&&!post.mine))return;
    openPost(post); setEditing(structuredClone(post));
  }
  function closePanel() {
    if (busy) return;
    if (dirty && !window.confirm('저장하지 않은 내용이 있습니다. 저장하지 않고 닫을까요?')) return;
    setEditing(null); setSelected(null); setDirty(false); setSlashBlock(null); setError('');
  }
  function newPost() {
    if(!canWrite)return;
    const destination = remote ? (channel?.space==='members'?channel.id:'experience') : channel?.id || (selectedSpace === 'region' ? 'region-0' : selectedSpace === 'members' ? 'experience' : 'common');
    setSelected(null); setEditing({ id: crypto.randomUUID(), title: '', channel: destination, mine:true, author: remote ? memberName||'나' : '나 · 미리보기', updatedAt: new Date().toISOString(), blocks: [{ id: crypto.randomUUID(), type: 'text', text: '' }], attachments: [], tags: [], pinned: false, example: false, draft: true, comments: [] });
    setDirty(false); setTagText(''); setError(''); setMessage(''); setRemovedBlock(null);
  }
  function edit(update: Partial<LibraryPost>) { setEditing(post => post ? { ...post, ...update } : post); setDirty(true); }
  function editBlock(id: string, update: Partial<Block>) { if (editing) edit({ blocks: editing.blocks.map(block => block.id === id ? { ...block, ...update } : block) }); }
  function addBlock(type: Block['type']) {
    if (!editing || editing.blocks.length >= 80) return;
    if (slashBlock) { editBlock(slashBlock, { type, text: '', checked: false }); setSlashBlock(null); }
    else edit({ blocks: [...editing.blocks, { id: crypto.randomUUID(), type, text: '', checked: false }] });
  }
  function moveBlock(index: number, offset: number) {
    if (!editing || index + offset < 0 || index + offset >= editing.blocks.length) return;
    const next = [...editing.blocks]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; edit({ blocks: next });
  }
  async function savePost(draft: boolean) {
    if (!editing || !canWrite) return;
    const failure = postError(editing); if (failure) { setError(failure); return; }
    const post = { ...editing, title: editing.title.trim(), tags: [...new Set(tagText.split(',').map(tag => tag.trim()).filter(Boolean))].slice(0, 8), updatedAt: new Date().toISOString(), draft };
    if(remote) {
      setBusy(true); setError('');
      try {
        const saved=await saveShared(remote,post);
        setWorkspace(old=>({...old,posts:[saved,...old.posts.filter(item=>item.id!==saved.id)]}));
        setDirty(false); setEditing(null); setSelected(null); setSlashBlock(null);
        choose(draft?'drafts':'mine');
        setMessage(draft?'나만 볼 수 있도록 임시저장했습니다.':editing.revision&&!editing.draft?'수정한 내용을 저장했습니다.':'멤버 나눔터에 공유했습니다.');
      }catch(reason){setError(reason instanceof Error?reason.message:'저장에 실패했습니다. 다시 시도해 주세요.');}
      finally {setBusy(false);}
      return;
    }
    const next = { ...workspace, posts: [post, ...workspace.posts.filter(item => item.id !== post.id)] };
    if (await persist(next)) { setDirty(false); setEditing(null); setSelected(post.id); setFilter(draft ? 'drafts' : post.channel); setQuery(''); setSource('all'); setMessage(draft ? '임시저장했습니다.' : '이 브라우저의 자료 목록에 저장했습니다.'); }
  }
  async function toggleSaved(post: LibraryPost) {
    const saved = workspace.saved.includes(post.id) ? workspace.saved.filter(id => id !== post.id) : [...workspace.saved, post.id];
    if (await persist({ ...workspace, saved })) setMessage(saved.includes(post.id) ? '저장한 자료에 추가했습니다.' : '저장한 자료에서 해제했습니다.');
  }
  function attachFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []); event.target.value = '';
    if (!editing || !files.length) return;
    if (files.length + editing.attachments.length > 5 || files.some(file => file.size > 20 * 1024 * 1024)) { setError('첨부는 파일당 20MB, 자료당 5개까지 가능합니다.'); return; }
    if(remote && (files.some(f=>!f.size) || [...files,...editing.attachments.filter(f=>f.blob)].reduce((n,f)=>n+f.size,0)>20*1024*1024)){
      setError('빈 파일은 제외하고 한 번에 20MB까지 첨부해 주세요.');return;
    }
    edit({ attachments: [...editing.attachments, ...files.map(file => ({ id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, blob: file }))] }); setError('');
  }
  async function addComment() {
    if (!current || !comment.trim()) return;
    const post = { ...current, comments: [...current.comments, { id: crypto.randomUUID(), text: comment.trim(), createdAt: new Date().toISOString() }] };
    if (await persist({ ...workspace, posts: workspace.posts.map(item => item.id === post.id ? post : item) })) { setComment(''); setMessage('댓글을 이 브라우저에 저장했습니다.'); }
  }
  function navButton(id: string, name: string, icon?: string) {
    const item=channelById(id);
    if (!preview && item && libraryAudience(item)!=='member') {
      const role=libraryAudience(item)==='executive'?'임원':item.audience;
      return <a key={id} className={`${s.navItem} ${s.restricted} ${filter===id?s.active:''}`}
        href={`/library?channel=${encodeURIComponent(id)}`} aria-current={filter===id?'page':undefined}
        aria-label={`${name} · ${role} 전용`}><span>{name}</span><Icon name="lock" /></a>;
    }
    return <button key={id} className={`${s.navItem} ${filter === id ? s.active : ''}`} aria-current={filter === id ? 'page' : undefined} onClick={() => choose(id)}>{icon && <Icon name={icon} />}<span>{name}</span></button>;
  }

  return <div className={s.app}>
    <a href="#library-content" className={s.skip}>자료 목록으로 바로가기</a>
    <header className={s.header}>
      <button className={s.mobileMenu} aria-label="자료실 메뉴" aria-expanded={sidebarOpen} aria-controls="library-sidebar" onClick={() => setSidebarOpen(!sidebarOpen)}><Icon name="menu" /></button>
      <Link href="/" className={s.brand} aria-label="BNI Hub 홈"><span>BNI</span><b>Library</b></Link>
      <span className={s.headerDivider} /><strong className={s.siteName}>BNI 코리아 자료실</strong>
      {memberName&&<Link href="/account/settings" className={s.member}>{memberName} 대표님{trial?' · 개발용':''}</Link>}
      <Link href="/" className={s.backHome}>BNI Hub로 <Icon name="north_east" /></Link>
    </header>
    {!preview && lockedChannel && <LibraryRoleGate channelId={lockedChannel} />}
    {remote && testing && <div className={s.preview}><span>{trial?'개발용 Pay':'테스트 자료실'}</span>연습용 자료만 올려 주세요. 공유하면 이 테스트 공간의 다른 멤버도 볼 수 있습니다.</div>}
    {preview && <div className={s.preview}><span>화면 미리보기</span>예시 자료입니다. 작성한 글·첨부는 이 브라우저에만 저장됩니다.</div>}
    <div className={s.layout}>
      {sidebarOpen && <button className={s.scrim} aria-label="메뉴 닫기" onClick={() => setSidebarOpen(false)} />}
      <aside id="library-sidebar" className={`${s.sidebar} ${sidebarOpen ? s.sidebarOpen : ''}`} aria-label="자료실 분류">
        <div className={s.sidebarIntro}><span>우리의 경험이</span><strong>함께 쓰는 자산으로.</strong></div>
        <nav aria-label="자료실 메뉴">
          <div className={s.navGroup}>{navButton('all', '모든 자료', 'search')}{(remote||preview)&&navButton('mine','내가 공유한 자료','folder_shared')}{preview&&navButton('saved', '저장한 자료', 'bookmark')}{(remote||preview)&&navButton('drafts', '내 임시저장', 'edit_note')}</div>
          <div className={s.navGroup}>{navButton('hq', '본사 공식 자료', 'verified')}
            <div className={s.childNav}>{channels.filter(item => item.space === 'hq' && !item.leadership).map(item => navButton(item.id, item.name))}
              <details open={channel?.leadership || undefined}><summary>리더십팀 자료 <Icon name="expand_more" /></summary>{channels.filter(item => item.leadership).map(item => navButton(item.id, item.name))}</details>
            </div>
          </div>
          <div className={s.navGroup}>{navButton('region', '지역별 자료실', 'location_on')}<details className={s.childNav} open={selectedSpace === 'region' || undefined}><summary>지역 선택 <Icon name="expand_more" /></summary>{channels.filter(item => item.space === 'region').map(item => navButton(item.id, item.name))}</details></div>
          <div className={s.navGroup}>{navButton('members', '멤버 나눔터', 'groups')}<div className={s.childNav}>{channels.filter(item => item.space === 'members').map(item => navButton(item.id, item.name))}</div></div>
        </nav>
        <p className={s.sidebarFoot}>본사 자료부터 멤버의 노하우까지,<br />한곳에서 찾고 나눕니다.</p>
      </aside>
      <main id="library-content" className={s.main}>
        <div className={s.breadcrumb}>자료실 <span>/</span> {title}</div>
        <div className={s.titleRow}><div><div className={s.eyebrow}>{selectedSpace === 'region' ? 'REGIONAL ARCHIVE' : selectedSpace === 'members' ? 'MEMBER COMMONS' : 'BNI KOREA LIBRARY'}</div><h1>{title}</h1><p>{description}</p></div><button className={s.primary} disabled={!canWrite} onClick={newPost}><Icon name="add" />자료 올리기</button></div>
        {channel?.space === 'region' && <div className={s.regionIntro}><Icon name="folder_open" /><p><strong>{channel.name}의 자료와 기록</strong><span>지역의 교육·행사·운영 경험을 모아두는 전용 공간입니다.</span></p></div>}
        <div className={s.searchBar}><Icon name="search" /><input ref={searchInput} aria-label="자료 검색" placeholder="제목, 내용, 태그로 찾아보세요" value={query} onChange={event => setQuery(event.target.value)} />{query && <button aria-label="검색어 지우기" onClick={() => { setQuery(''); searchInput.current?.focus(); }}><Icon name="close" /></button>}<select aria-label="자료 출처" value={source} onChange={event => setSource(event.target.value)}><option value="all">모든 출처</option>{Object.entries(spaces).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}</select></div>
        {query && filter !== 'all' && <button className={s.searchAll} onClick={() => { setFilter('all'); setSource('all'); }}>모든 자료에서 ‘{query}’ 검색하기 <Icon name="arrow_forward" /></button>}
        {error && !open && <p role="alert" className={s.error}>{error}</p>}
        {remote && storageBlocked && <button className={s.secondary} onClick={()=>{setStorageBlocked(false);setError('');setRefresh(n=>n+1);}}>다시 불러오기</button>}
        {remote && !ready && !storageBlocked && <p role="status" className={s.status}>자료를 불러오는 중입니다.</p>}
        {(!remote||ready)&&<><div className={s.listHeading}><span aria-live="polite">{listing.length}개 자료{query && ' · 검색 결과'}</span><span>{preview?'고정 자료 먼저 · ':''}최근 수정순</span></div>
        <div className={s.list}>
          {listing.map(post => {
            const category = channelById(post.channel)!;
            return <div key={post.id} className={s.row}>
              <button className={s.openPost} onClick={() => openPost(post)} aria-label={`${post.title} 열기`}>
                <span className={s.documentIcon}><Icon name={post.attachments.length ? 'attach_file' : 'article'} /></span>
                <span className={s.rowBody}><span className={s.rowTitle}>{post.pinned && <Icon name="push_pin" />}<strong>{post.title}</strong>{post.draft && <em>임시저장</em>}</span><span className={s.rowMeta}><span className={category.space === 'hq' ? s.official : ''}>{spaces[category.space].name}</span><i>·</i>{category.name}<i>·</i>{post.author}</span><span className={s.tags}>{post.tags.map(tag => <span key={tag}>#{tag}</span>)}</span></span>
                <span className={s.rowDate}>{shortDate(post.updatedAt)}<small>{post.attachments.length ? `첨부 ${post.attachments.length}` : '문서'}{post.comments.length ? ` · 댓글 ${post.comments.length}` : ''}</small></span>
              </button>
              {preview&&<button className={`${s.saveButton} ${workspace.saved.includes(post.id) ? s.saved : ''}`} aria-label={`${post.title} 저장`} aria-pressed={workspace.saved.includes(post.id)} disabled={!canWrite} onClick={() => toggleSaved(post)}><Icon name="bookmark" /></button>}
              {remote && post.mine && <button className={s.saveButton} aria-label={post.title+' 수정'} title="수정" disabled={!canWrite} onClick={()=>startEdit(post)}><Icon name="edit" /></button>}
            </div>;
          })}
          {!listing.length && <div className={s.empty}><Icon name={query ? 'search_off' : 'folder_open'} /><h2>{query ? '일치하는 자료가 없어요' : filter === 'mine' ? '아직 공유한 자료가 없어요' : filter === 'saved' ? '저장한 자료가 아직 없어요' : filter === 'drafts' ? '작성 중인 자료가 없어요' : '첫 번째 자료를 기다리고 있어요'}</h2><p>{query ? '다른 검색어나 출처를 선택해 보세요.' : remote && filter==='mine' ? '자료 올리기를 눌러 멤버들과 첫 자료를 나눠 보세요.' : !preview ? '등록된 자료가 아직 없습니다.' : filter === 'saved' ? '자료 옆 책갈피를 눌러 모아둘 수 있어요.' : '자료 올리기로 글과 파일을 정리해 보세요.'}</p>{preview && filter !== 'saved' && !query && <button className={s.secondary} disabled={!canWrite} onClick={newPost}>자료 올리기 <Icon name="add" /></button>}</div>}
        </div>
        </>}
        <div className={s.pageFoot}><Icon name="info" /><span>{preview ? '현재는 예시 자료로 구성된 개발 화면입니다. 실제 자료와 회원별 접근 권한은 이관 단계에서 연결합니다.' : remote ? '공유한 자료는 ‘내가 공유한 자료’에서, 작성 중인 글은 ‘내 임시저장’에서 확인하세요.' : '자료가 등록되면 이곳에서 확인할 수 있습니다.'}</span></div>
        <p role="status" className={s.status}>{!open ? message : ''}</p>
      </main>
    </div>
    <dialog ref={dialog} className={s.panel} aria-labelledby="library-panel-title" onCancel={event => { event.preventDefault(); closePanel(); }}>
      <div className={s.panelBar}><button aria-label="자료 패널 닫기" className={s.iconButton} onClick={closePanel} disabled={busy}><Icon name="close" /></button><span>{editing ? '자료 작성' : '자료 보기'}</span><div>{!editing && current && (preview||current.mine) && <>{preview&&<button className={s.iconButton} aria-label="이 자료 저장" aria-pressed={workspace.saved.includes(current.id)} disabled={!canWrite} onClick={() => toggleSaved(current)}><Icon name={workspace.saved.includes(current.id) ? 'bookmark_added' : 'bookmark_add'} /></button>}<button className={s.secondary} disabled={!canWrite} onClick={()=>startEdit(current)}>수정 <Icon name="edit" /></button></>}</div></div>
      {editing ? <form inert={busy} className={s.editor} onSubmit={event => { event.preventDefault(); void savePost(false); }}>
        <div className={s.editorIntro}><span>LIBRARY · 새롭게 나누는 경험</span><h2 id="library-panel-title">{editing.revision&&!editing.draft?'자료 수정':'자료를 정리해 보세요'}</h2></div>
        <label className={s.field}>올릴 공간<select value={editing.channel} onChange={event => edit({ channel: event.target.value })}>{Object.entries(spaces).filter(([id])=>preview||id==='members').map(([id, space]) => <optgroup key={id} label={space.name}>{channels.filter(item => item.space === id).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></label>
        <input className={s.titleInput} aria-label="자료 제목" placeholder="제목을 입력하세요" maxLength={160} value={editing.title} onChange={event => edit({ title: event.target.value })} />
        <div className={s.editorMeta}><Icon name="group" />대상 안내 · {channelById(editing.channel)?.audience}<span>{preview?'실제 권한 연결 전':'멤버 나눔터'}</span></div>
        <label className={s.tagField}><Icon name="tag" /><input aria-label="자료 태그" placeholder="태그를 쉼표로 구분해 입력하세요" maxLength={200} value={tagText} onChange={event => { setTagText(event.target.value); setDirty(true); }} /></label>
        <div className={s.blocks}>{editing.blocks.map((block, index) => <div key={block.id} className={`${s.editBlock} ${block.type === 'heading' ? s.headingBlock : ''}`}>
          <div className={s.blockTools}><select aria-label={`${index + 1}번 블록 종류`} value={block.type} onChange={event => editBlock(block.id, { type: event.target.value as Block['type'] })}><option value="text">텍스트</option><option value="heading">제목</option><option value="check">체크리스트</option></select><button type="button" aria-label={`${index + 1}번 블록 위로`} disabled={index === 0} onClick={() => moveBlock(index, -1)}><Icon name="arrow_upward" /></button><button type="button" aria-label={`${index + 1}번 블록 아래로`} disabled={index === editing.blocks.length - 1} onClick={() => moveBlock(index, 1)}><Icon name="arrow_downward" /></button><button type="button" aria-label={`${index + 1}번 블록 제거`} onClick={() => { setRemovedBlock({ block, index }); edit({ blocks: editing.blocks.filter(item => item.id !== block.id) }); }}><Icon name="close" /></button></div>
          <div className={s.blockInput}>{block.type === 'check' && <input type="checkbox" aria-label={`${index + 1}번 항목 완료`} checked={!!block.checked} onChange={event => editBlock(block.id, { checked: event.target.checked })} />}<textarea aria-label={`${index + 1}번 블록 내용`} rows={block.type === 'text' ? 3 : 1} placeholder={block.type === 'heading' ? '소제목' : block.type === 'check' ? '확인할 항목' : '내용을 입력하세요. /로 블록 종류를 선택할 수 있어요.'} value={block.text} onChange={event => { editBlock(block.id, { text: event.target.value }); setSlashBlock(event.target.value === '/' ? block.id : null); }} /></div>
          {slashBlock === block.id && <div className={s.slashMenu}><span>블록 종류</span>{(['text', 'heading', 'check'] as const).map((type, i) => <button key={type} type="button" onClick={() => addBlock(type)}>{['텍스트', '제목', '체크리스트'][i]}</button>)}</div>}
        </div>)}</div>
        {removedBlock && <button className={s.undo} type="button" onClick={() => { const next = [...editing.blocks]; next.splice(removedBlock.index, 0, removedBlock.block); edit({ blocks: next }); setRemovedBlock(null); }}>제거한 블록 되돌리기</button>}
        <div className={s.addBlocks}><button type="button" onClick={() => addBlock('text')}><Icon name="add" />텍스트</button><button type="button" onClick={() => addBlock('heading')}><Icon name="title" />제목</button><button type="button" onClick={() => addBlock('check')}><Icon name="check_box" />체크리스트</button><button type="button" onClick={() => fileInput.current?.click()}><Icon name="attach_file" />파일 첨부</button><input ref={fileInput} type="file" aria-label="첨부파일 선택" multiple onChange={attachFiles} hidden /></div>
        {editing.attachments.length > 0 && <div className={s.editorFiles}>{editing.attachments.map(file =>
          <div key={file.id}><Icon name="attach_file" /><span>{file.name}<small>{fileSize(file.size)}</small></span>
            {remote && !file.blob && <a href={downloadHref(editing.id,file.id)} aria-label={file.name+' 내려받기'} download={file.name}><Icon name="download" /></a>}
            <button type="button" aria-label={`${file.name} 첨부 해제`} onClick={() => edit({ attachments: editing.attachments.filter(item => item.id !== file.id) })}><Icon name="close" /></button>
          </div>)}</div>}
        {remote&&<p className={s.editorMeta}>첨부는 최대 5개, 한 번에 20MB까지 가능합니다.</p>}
        {preview&&<label className={s.pinField}><input type="checkbox" checked={editing.pinned} onChange={event => edit({ pinned: event.target.checked })} />목록 위에 고정</label>}
        <div className={s.editorFooter}><p>{preview?'이 브라우저에 저장되며 다른 멤버에게 공개되지 않습니다.':editing.draft?(testing?'임시저장한 글은 나만 볼 수 있어요. 공유하면 이 테스트 공간의 멤버가 볼 수 있어요.':'임시저장한 글은 나만 볼 수 있어요. 공유하면 전체 멤버가 볼 수 있어요.'):'수정하면 멤버들에게 변경된 내용이 보입니다.'}</p>{error && <p role="alert" className={s.error}>{error}</p>}<div>{(preview||editing.draft)&&<button type="button" className={s.secondary} disabled={!canWrite} onClick={() => savePost(true)}>임시저장</button>}<button type="submit" className={s.primary} disabled={!canWrite}>{busy ? '저장 중…' : preview?'자료 저장':editing.draft?'멤버에게 공유':'수정 저장'}<Icon name="arrow_forward" /></button></div></div>
      </form> : current ? <article className={s.article}>
        <div className={s.articleLabel}>{spaces[channelById(current.channel)!.space].name}<span>/</span>{labelFor(current.channel)}</div>
        <h2 id="library-panel-title">{current.title}</h2>
        <div className={s.articleMeta}><div><span className={s.avatar}>{current.example ? 'B' : current.mine||preview?'나':current.author.slice(0,1)}</span><span><strong>{current.author}</strong><small>{shortDate(current.updatedAt)} 수정</small></span></div><span className={s.audience}><Icon name="group" />{channelById(current.channel)?.audience}</span></div>
        {current.draft && <p className={s.draftNote}>임시저장한 자료입니다. 편집에서 내용을 이어 작성할 수 있어요.</p>}
        {current.example && <p className={s.exampleNote}>화면 검토용 예시입니다. 실제 본사 지침이나 이관된 자료가 아닙니다.</p>}
        <div className={s.articleBody}>{current.blocks.map(block => block.type === 'heading' ? <h3 key={block.id}>{block.text}</h3> : block.type === 'check' ? <div className={s.readCheck} key={block.id}><Icon name={block.checked ? 'check_box' : 'check_box_outline_blank'} /><span>{block.text}</span></div> : <p key={block.id}>{block.text}</p>)}</div>
        {!!current.attachments.length && <section className={s.attachments} aria-label="첨부파일"><h3>첨부파일 <span>{current.attachments.length}</span></h3>{current.attachments.map(file => <AttachmentLink key={file.id} file={file} post={current.id} />)}</section>}
        <div className={s.articleTags}>{current.tags.filter(Boolean).map(tag => <button key={tag} onClick={() => { setQuery(tag); setFilter('all'); setSource('all'); closePanel(); }}>#{tag}</button>)}</div>
        {preview&&<section className={s.comments} aria-label="자료 댓글"><h3>함께 나누는 이야기 <span>{current.comments.length}</span></h3>{current.comments.map(item => <div className={s.comment} key={item.id}><span className={s.avatar}>나</span><div><strong>나 · 미리보기 <small>{shortDate(item.createdAt)}</small></strong><p>{item.text}</p></div></div>)}<form onSubmit={event => { event.preventDefault(); void addComment(); }}><label htmlFor="library-comment">자료에 대한 경험이나 질문을 남겨보세요</label><textarea id="library-comment" rows={3} maxLength={2000} value={comment} onChange={event => setComment(event.target.value)} placeholder="댓글을 작성하세요" /><div><small>댓글도 이 브라우저에만 저장됩니다.</small><button className={s.secondary} disabled={!canWrite || !comment.trim()}>댓글 저장</button></div></form></section>}
        {error && <p role="alert" className={s.error}>{error}</p>}
      </article> : <h2 id="library-panel-title">자료실</h2>}
      <p role="status" className={s.panelStatus}>{message}</p>
    </dialog>
  </div>;
}
