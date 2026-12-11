 let detailHovered='';
 function detailAreaFor(name){const r=regionData();return r?.areas.find(a=>a.shapes.includes(name)||(!a.shapes.length&&a.name===r.name));}
 function detailActiveArea(){return detailHovered?(detailHovered.startsWith('area:')?detailHovered.slice(5):''):state.area;}
 function detailIsHighlighted(name){const active=detailActiveArea();return detailHovered==='feature:'+name||!!active&&detailAreaFor(name)?.name===active;}
 function detailProject(x,y){const m=detailReliefMatrix;return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
 function setDetailHover(name){detailHovered=name;renderDetailHighlight();syncMapLeaders();}
 function renderDetailHighlight(){
  const el=$('#one-detail-map-canvas'),svg=el.querySelector('.one-detail-relief-map');if(!svg)return;
  const raised=[];svg.querySelectorAll('.one-detail-shape').forEach(tile=>{const highlighted=detailIsHighlighted(tile.dataset.feature);tile.classList.toggle('is-highlighted',highlighted);if(highlighted)raised.push(tile.getAttribute('href'));});
  el.querySelectorAll('.one-detail-map-label').forEach(label=>{label.classList.toggle('is-highlighted',label.dataset.areaName===detailActiveArea());label.dataset.hasChapter=String(regionData().areas.some(a=>a.name===label.dataset.areaName&&a.chapters.length>0));});
  const overlay=svg.querySelector('.one-relief-selected');overlay.replaceChildren();overlay.dataset.hasChapter=String(regionData().areas.some(a=>a.name===detailActiveArea()&&a.chapters.length>0));
  for(let lift=0;lift<reliefLift;lift++){const layer=svgElement('g',{transform:`translate(0 ${-lift})`});for(const href of raised)layer.append(svgElement('use',{href,class:'one-relief-selected-side'}));overlay.append(layer);}
  const top=svgElement('g',{transform:`translate(0 ${-reliefLift})`});for(const href of raised)top.append(svgElement('use',{href,class:'one-relief-selected-top'}));overlay.append(top);
 }
 function renderMap(){
  const r=regionData(),container=$('#one-detail-map-canvas');detailHovered='';container.replaceChildren();container.classList.add('one-detail-relief-canvas');if(!r)return;
  const svg=svgElement('svg',{viewBox:'0 0 500 420',class:'one-detail-map one-detail-relief-map',role:'img','aria-label':`${state.region} 입체 상세 지도, 마우스를 올리거나 선택한 권역만 빨간색으로 표시`,style:'--relief-top:url(#bni-detail-top)'});
  const title=svgElement('title',{});title.textContent=state.region+' 행정구역과 BNI 권역';svg.append(title);
  const defs=svgElement('defs',{}),gradient=svgElement('linearGradient',{id:'bni-detail-top',x1:0,y1:0,x2:.6,y2:1});gradient.append(svgElement('stop',{offset:0,'stop-color':'#fff'}),svgElement('stop',{offset:1,'stop-color':'#e5e7e9'}));
  const filter=svgElement('filter',{id:'bni-detail-shadow',x:'-35%',y:'-25%',width:'170%',height:'165%'});filter.append(svgElement('feGaussianBlur',{stdDeviation:5}));defs.append(gradient,filter);
  r.features.forEach((f,i)=>defs.append(svgElement('path',{id:`bni-detail-${i}`,d:f.path})));svg.append(defs);
  const addShapes=(group,attributes={})=>r.features.forEach((f,i)=>group.append(svgElement('use',{href:`#bni-detail-${i}`,...attributes})));
  const plane=svgElement('g',{class:'one-relief-plane',transform:`matrix(${detailReliefMatrix.join(' ')})`});
  const shadow=svgElement('g',{class:'one-relief-shadow',transform:'translate(3 23)',filter:'url(#bni-detail-shadow)','aria-hidden':'true'});addShapes(shadow);plane.append(shadow);
  const sides=svgElement('g',{class:'one-relief-sides','aria-hidden':'true'});for(let depth=reliefDepth;depth>0;depth--){const layer=svgElement('g',{transform:`translate(0 ${depth})`,fill:`rgb(${192-depth*2},${196-depth*2},${202-depth*2})`});addShapes(layer);sides.append(layer);}plane.append(sides);
  const grooves=svgElement('g',{class:'one-relief-grooves',transform:'translate(0 2.5)','aria-hidden':'true'});addShapes(grooves);plane.append(grooves);
  const tops=svgElement('g',{});r.features.forEach((f,i)=>{const a=detailAreaFor(f.name),tile=svgElement('use',{href:`#bni-detail-${i}`,class:'one-detail-shape'+(a?.chapters.length?' one-has-chapter':'')+(a?.name===state.area?' is-selected':''),'data-feature':f.name});
   tile.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')setDetailHover(a?'area:'+a.name:'feature:'+f.name);});tile.addEventListener('pointerleave',()=>setDetailHover(''));
   if(a){tile.dataset.mapArea=a.name;tile.classList.add('cursor-interaction');tile.addEventListener('click',()=>selectArea(a.name));}tops.append(tile);});plane.append(tops);
  const bevels=svgElement('g',{class:'one-relief-bevels',transform:'translate(0 -.8)','aria-hidden':'true'});addShapes(bevels);plane.append(bevels,svgElement('g',{class:'one-relief-selected','aria-hidden':'true'}));svg.append(plane);
  const leaders=svgElement('g',{class:'one-relief-leaders','aria-hidden':'true'});for(const a of r.areas)leaders.append(svgElement('path',{'data-leader-area':a.name}));svg.append(leaders);container.append(svg);
  for(const a of r.areas){const b=element('button','one-detail-map-label cursor-interaction');b.type='button';b.style[a.label.side]='1%';b.style.top=a.label.y+'%';b.dataset.areaName=a.name;b.setAttribute('aria-label',`${a.name}, ${a.chapters.length}개 챕터`);b.setAttribute('aria-pressed',String(state.area===a.name));b.append(element('strong','',a.name),element('small','',a.chapters.length+'개 챕터'));b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')setDetailHover('area:'+a.name);});b.addEventListener('pointerleave',()=>setDetailHover(''));b.addEventListener('click',()=>selectArea(a.name));container.append(b);}
  renderDetailHighlight();syncMapLeaders();
 }
 function syncMapLeaders(){
  const r=regionData(),el=$('#one-detail-map-canvas');if(!r||!el.clientWidth||!el.clientHeight)return;
  const width=el.clientWidth,height=el.clientHeight,scale=Math.min(width/500,height/420),offsetX=(width-500*scale)/2,offsetY=(height-420*scale)/2;
  el.querySelectorAll('[data-leader-area]').forEach(line=>{const a=r.areas.find(a=>a.name===line.dataset.leaderArea);if(!a)return;const from=detailProject(a.point[0],a.point[1]-(a.name===detailActiveArea()?reliefLift:0));const labelWidth=Math.min(115,Math.max(66,width*.24)),edge=a.label.side==='left'?width*.01+labelWidth:width*.99-labelWidth;line.setAttribute('d',`M${from.join(',')} L${(edge-offsetX)/scale},${(a.label.y/100*height-offsetY)/scale}`);line.classList.toggle('is-active',a.name===detailActiveArea());});
 }
