'use client';
import {useState,type ReactNode} from 'react';
import {EditorContent,useEditor} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {TextStyle,Color} from '@tiptap/extension-text-style';
import {TableKit} from '@tiptap/extension-table';
import {outline,relatedLink,type EventFields} from '@/lib/training/calendar';
import s from './guide.module.css';

const paragraph=(text='')=>({type:'paragraph',content:text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(part=>
  part.startsWith('**')&&part.endsWith('**')?{type:'text',text:part.slice(2,-2),marks:[{type:'bold'}]}:{type:'text',text:part})});
type EditorValue=Pick<EventFields,'rich'|'description'>;
export default function GuideEditor({value,change,news=false}:{value:EditorValue;change:(v:Partial<EditorValue>)=>void;news?:boolean}){
  const [url,setUrl]=useState<string|null>(null);
  const [problem,setProblem]=useState('');
  const editor=useEditor({
    immediatelyRender:false,shouldRerenderOnTransaction:true,
    extensions:[StarterKit.configure({heading:false,blockquote:false,code:false,codeBlock:false,horizontalRule:false,
      link:{openOnClick:false,defaultProtocol:'https',protocols:['https','http'],isAllowedUri:href=>!!href&&relatedLink.safeParse(href).success}}),
      TextStyle,Color,TextAlign.configure({types:['paragraph']}),TableKit],
    content:value.rich?JSON.parse(value.rich):{type:'doc',content:value.description.split('\n').map(paragraph)},
    editorProps:{attributes:{class:s.prose,role:'textbox','aria-label':news?'내용':'교육 안내','aria-multiline':'true'}},
    onUpdate:({editor:e})=>change({rich:JSON.stringify(e.getJSON()),description:e.getText({blockSeparator:'\n'})}),
  });
  if(!editor)return <p>편집기를 여는 중…</p>;
  const chain=()=>editor.chain().focus();
  function tool(label:string,icon:ReactNode,run:()=>unknown,active?:boolean,off=false){
    return <button key={label} type="button" aria-label={label} title={label} aria-pressed={active} disabled={off}
      onMouseDown={e=>e.preventDefault()} onClick={()=>run()}>{icon}</button>;
  }
  function insertGuide(){
    const start=editor!.isEmpty?0:editor!.state.doc.content.size;
    const content=outline.flatMap(label=>[paragraph('**'+label+'**'),paragraph()]);
    if(editor!.isEmpty)editor!.commands.setContent({type:'doc',content});
    else chain().insertContentAt(start,content).run();
    const pos=start+outline[0].length+3;
    chain().setTextSelection(pos).unsetBold().scrollIntoView().run();
  }
  function link(){
    if(!url?.trim()){chain().extendMarkRange('link').unsetLink().run();setUrl(null);return;}
    const parsed=relatedLink.safeParse(url);
    if(!parsed.success){setProblem('주소를 확인해 주세요. 예) hub.bnikorea.com');return;}
    if(editor!.state.selection.empty&&!editor!.isActive('link'))chain().insertContent({
      type:'text',text:parsed.data,marks:[{type:'link',attrs:{href:parsed.data}}]}).run();
    else chain().extendMarkRange('link').setLink({href:parsed.data}).run();
    setUrl(null);
  }
  return <div className={s.editor}>
    {!news&&<div className={s.heading}><b>교육 안내</b><button type="button" onClick={insertGuide}>안내 양식 넣기</button></div>}
    <div role="group" aria-label={news?'교육 소식 서식':'교육 안내 서식'} className={s.bar}>
      {tool('굵게',<b>B</b>,()=>chain().toggleBold().run(),editor.isActive('bold'))}
      {tool('기울임',<i>I</i>,()=>chain().toggleItalic().run(),editor.isActive('italic'))}
      {tool('밑줄',<u>U</u>,()=>chain().toggleUnderline().run(),editor.isActive('underline'))}
      {tool('취소선',<s>S</s>,()=>chain().toggleStrike().run(),editor.isActive('strike'))}
      <label title="텍스트 색상" className={s.color}>A<input type="color" aria-label="텍스트 색상" defaultValue="#c51932" onChange={e=>chain().setColor(e.target.value).run()}/></label>
      <span/>
      {(['left','center','right'] as const).map((dir,i)=>tool(['왼쪽 정렬','가운데 정렬','오른쪽 정렬'][i],
        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 18 18">
          <path d="M1 3h16M1 11h16"/><path d={'M'+(1+i*3)+' 7h10M'+(1+i*3)+' 15h10'}/></svg>,
        ()=>chain().setTextAlign(dir).run(),editor.isActive({textAlign:dir})))}
      {tool('번호 목록','1. ☰',()=>chain().toggleOrderedList().run(),editor.isActive('orderedList'))}
      {tool('글머리 목록','• ☰',()=>chain().toggleBulletList().run(),editor.isActive('bulletList'))}
      <span/>
      {tool('링크 삽입','링크',()=>{setUrl(url===null?editor.getAttributes('link').href??'':null);setProblem('');},editor.isActive('link'))}
      {tool('표 삽입','표',()=>chain().insertTable({rows:3,cols:2,withHeaderRow:true}).run(),editor.isActive('table'),editor.isActive('table'))}
      {tool('실행 취소','↶',()=>chain().undo().run(),undefined,!editor.can().undo())}
      {tool('다시 실행','↷',()=>chain().redo().run(),undefined,!editor.can().redo())}
      {tool('서식 지우기','지우개',()=>chain().unsetAllMarks().clearNodes().run())}
      {editor.isActive('table')&&<div>{tool('행 추가','행 +',()=>chain().addRowAfter().run())}{tool('열 추가','열 +',()=>chain().addColumnAfter().run())}{tool('행 삭제','행 −',()=>chain().deleteRow().run())}{tool('열 삭제','열 −',()=>chain().deleteColumn().run())}{tool('표 삭제','표 삭제',()=>chain().deleteTable().run())}</div>}
    </div>
    {url!==null&&<div className={s.link}><input autoFocus aria-label="본문 링크 주소" inputMode="url" placeholder="hub.bnikorea.com" value={url}
      onChange={e=>{setUrl(e.target.value);setProblem('');}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();link();}if(e.key==='Escape'){e.preventDefault();setUrl(null);}}}/>
      <button type="button" onClick={link}>{url.trim()?'적용':'링크 해제'}</button><button type="button" onClick={()=>setUrl(null)}>닫기</button>
      {problem&&<small role="alert">{problem}</small>}</div>}
    <EditorContent editor={editor}/>
  </div>;
}
