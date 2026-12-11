import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const repo=path.resolve(import.meta.dirname,'..');
const read=relative=>fs.readFileSync(path.join(repo,relative),'utf8');
const national=JSON.parse(read('lib/one/national-map.json'));
const layout=JSON.parse(read('lib/one/relief-layout.json'));
const catalog=JSON.parse(read('lib/one/map-data.json'));
const directory=JSON.parse(read('lib/one/service-directory.json'));
const use=(index,attributes='')=>`<use href="#bni-relief-region-${index}" ${attributes}/>`;
let svg=read('design/relief-map-template.svg');
svg=svg.replace('<!-- GEOMETRY -->',national.paths.map((p,i)=>`<path id="bni-relief-region-${i}" d="${p.path}"/>`).join(''));
const shadow=`<g class="one-relief-shadow" transform="translate(3 23)" filter="url(#bni-relief-shadow)" aria-hidden="true">${national.paths.map((p,i)=>use(i)).join('')}</g>`;
const sides=Array.from({length:layout.depth},(_,i)=>layout.depth-i).map(depth=>`<g transform="translate(0 ${depth})" fill="rgb(${192-depth*2},${196-depth*2},${202-depth*2})">${national.paths.map((p,i)=>use(i)).join('')}</g>`).join('');
const tops=national.paths.map((p,i)=>use(i,`class="one-province${catalog.regions[p.name]?' one-has-chapter cursor-interaction':''}" data-area="${p.name}"`)).join('');
const outlines=national.paths.map((p,i)=>use(i)).join('');
svg=svg.replace('<!-- LAYERS -->',`<g class="one-relief-plane" transform="matrix(${layout.matrix.join(' ')})">${shadow}<g class="one-relief-sides" aria-hidden="true">${sides}</g><g class="one-relief-grooves" transform="translate(0 2.5)" aria-hidden="true">${outlines}</g><g>${tops}</g><g class="one-relief-bevels" transform="translate(0 -.8)" aria-hidden="true">${outlines}</g><g class="one-relief-selected" aria-hidden="true"></g></g>`);
let html=read('design/bni-one-light-index.html').replaceAll('bni-one-light-index','bni-one-relief-index');
html=html.replace(/<svg class="one-korea-map"[\s\S]*?<\/svg>/,svg);
html=html.replace('aria-label="BNI ONE 밝은 인덱스 디자인"','aria-label="BNI ONE 밝은 입체 지도 인덱스"');
const escapeHtml=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const directoryCards=directory.map(service=>{
  const values={NAME:service.name,DESCRIPTION:service.description,CLASS:`one-service-card--${service.id}${service.headline?' one-service-card--feature':''}`,PREVIEW:service.notice||service.description,ARIA:service.name+(service.href?' 바로가기':' 이용 안내')};
  const markup={
    PHOTO:service.image?`<img class="one-service-photo" alt="" loading="lazy" src="data:image/jpeg;base64,${fs.readFileSync(path.join(repo,'public',service.image)).toString('base64')}"/>`:'',
    HEADLINE:service.headline?`<span class="one-service-headline">${escapeHtml(service.headline)}</span>`:'',
    ICON:!service.headline&&service.href?`<i data-lucide="${escapeHtml(service.lucide)}" aria-hidden="true"></i>`:'',
    ENDING:service.href?'<span class="one-service-arrow" aria-hidden="true">↗</span>':'<span class="one-service-status">준비 중</span>'
  };
  return read('design/service-card-template.html').replace(/__(\w+)__/g,(_,key)=>key in markup?markup[key]:escapeHtml(values[key]));
}).join('\n');
const directoryPattern=/<div class="light-directory">[\s\S]*?<\/div><\/div>/;
if(!directoryPattern.test(html))throw new Error('서비스 목록을 찾지 못했습니다.');
html=html.replace(directoryPattern,`<div class="light-directory one-service-directory"><h3>연결을 더 넓게</h3><div class="one-service-grid">${directoryCards}</div></div>`);
const match=html.match(/<script>\s*([\s\S]*?)<\/script>/);
if(!match)throw new Error('지도 스크립트가 없습니다.');
let js=match[1];
js=js.replace("accent:'#cf1732'","accent:'#cf2030'");
js=js.replace(/const nationalPositions=\{[^;]+;/,`const nationalPositions=${JSON.stringify(layout.labels)}; const reliefPoints=${JSON.stringify(national.points)}; const reliefLift=${layout.lift}; const reliefDepth=${layout.depth}; const detailReliefMatrix=${JSON.stringify(layout.detailMatrix)};`);
const syncStart=js.indexOf(' function syncNationalLeaders()'),syncEnd=js.indexOf('\n function restore(',syncStart);
if(syncStart<0||syncEnd<0)throw new Error('전국 지도 연결선 함수를 찾지 못했습니다.');
js=js.slice(0,syncStart)+read('design/relief-map-behavior.js')+js.slice(syncEnd);
js=js.replace('syncNationalLeaders();const total=','renderReliefSelection();syncNationalLeaders();const total=');
js=js.replace("function selectRegion(name,expand=true){", "function selectRegion(name,expand=true){reliefHovered='';");
js=js.replace("b.addEventListener('click',()=>selectRegion(name));", "b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')setReliefHover(name);});b.addEventListener('pointerleave',()=>setReliefHover(''));b.addEventListener('click',()=>selectRegion(name));");
js=js.replace("nationalSvg.querySelectorAll('.one-province').forEach(p=>{if", "nationalSvg.querySelectorAll('.one-province').forEach(p=>{p.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')setReliefHover(p.dataset.area);});p.addEventListener('pointerleave',()=>setReliefHover(''));if");
js=js.replaceAll('state.limit=6;','').replace('limit:6,','');
js=js.replace('items.slice(0,state.limit)','items');
js=js.replace("const items=currentChapters(),list=$('#one-chapter-list');list.replaceChildren();", "const items=currentChapters(),list=$('#one-chapter-list'),key=state.region+'/'+state.area,top=list.dataset.selection===key?list.scrollTop:0;list.dataset.selection=key;list.replaceChildren();");
js=js.replace(/  const more=\$\('#one-chapter-more'\);[^\n]+/, '  list.scrollTop=top;');
js=js.replace(/ \$\('#one-chapter-more'\)\.addEventListener[^\n]+\n/, '');
const detailStart=js.indexOf(' function renderMap()'),detailEnd=js.indexOf('\n function renderList()',detailStart);
if(detailStart<0||detailEnd<0)throw new Error('상세 지도 함수를 찾지 못했습니다.');
js=js.slice(0,detailStart)+read('design/detail-relief-behavior.js')+js.slice(detailEnd);
new vm.Script(js);
html=html.replace(match[0],`<script>\n${js}\n</script>`);
html=html.replace('<div id="one-chapter-list" aria-label="선택 지역의 챕터">', '<div class="one-chapter-scroll" role="region" aria-label="선택 지역의 챕터 목록" id="one-chapter-list">');
html=html.replace(/<button[^>]+id="one-chapter-more"[^>]*>[\s\S]*?<\/button>/,'');
const last=[...html.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].at(-1);
const offset=last.index+last[0].length;
html=html.slice(0,offset)+'\n<style>\n'+read('design/relief-map.css')+'\n'+read('design/service-directory.css')+'\n</style>\n'+html.slice(offset);
if(Buffer.byteLength(html)>1000000)throw new Error('시안 크기 초과');
fs.writeFileSync(path.join(repo,'design/bni-one-relief-index.html'),html);
fs.writeFileSync(path.join(repo,'components/one/light.css'),read('design/light-index.css').replaceAll('bni-one-light-index','bni-one-journey'));
fs.copyFileSync(path.join(repo,'design/relief-map.css'),path.join(repo,'components/one/relief.css'));
fs.copyFileSync(path.join(repo,'design/service-directory.css'),path.join(repo,'components/one/service-directory.css'));
console.log(JSON.stringify({output:'design/bni-one-relief-index.html',bytes:Buffer.byteLength(html),regions:national.paths.length,pins:0}));
