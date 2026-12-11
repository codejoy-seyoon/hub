 let reliefHovered='';
 function setReliefHover(name){reliefHovered=name;renderReliefSelection();syncNationalLeaders();}
 function renderReliefSelection(){
  const highlighted=reliefHovered||state.region;
  nationalSvg.querySelectorAll('.one-province').forEach(tile=>{tile.classList.toggle('is-highlighted',tile.dataset.area===highlighted);tile.classList.toggle('one-has-chapter',!!catalog.regions[tile.dataset.area]&&allChapters(catalog.regions[tile.dataset.area]).length>0);});
  canvas.querySelectorAll('.one-national-label').forEach(label=>{label.classList.toggle('is-highlighted',label.dataset.region===highlighted);label.dataset.hasChapter=String(allChapters(catalog.regions[label.dataset.region]).length>0);});
  const selected=nationalSvg.querySelector('.one-relief-selected');selected.replaceChildren();selected.dataset.hasChapter=String(!!catalog.regions[highlighted]&&allChapters(catalog.regions[highlighted]).length>0);
  const tile=nationalSvg.querySelector('.one-province.is-highlighted');
  if(tile){const href=tile.getAttribute('href');for(let lift=0;lift<reliefLift;lift++)selected.append(svgElement('use',{href,transform:`translate(0 ${-lift})`,class:'one-relief-selected-side'}));selected.append(svgElement('use',{href,transform:`translate(0 ${-reliefLift})`,class:'one-relief-selected-top'}));}
 }
 function syncNationalLeaders(){
  const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
  const scale=Math.min(width/430,height/470),offsetX=(width-430*scale)/2,offsetY=(height-470*scale)/2;
  const lines=nationalSvg.querySelector('.one-relief-leaders');lines.replaceChildren();
  for(const [name,label] of Object.entries(nationalPositions)){
   const point=reliefPoints[name];if(!point||!catalog.regions[name])continue;
   const y=point[1]-(name===(reliefHovered||state.region)?reliefLift:0);
   const from=[point[0]-.17*y+51,.1*point[0]+.86*y+18];
   const to=[(label[0]/430*width-offsetX)/scale,(label[1]/470*height-offsetY)/scale];
   lines.append(svgElement('path',{d:`M${from.join(',')} L${to.join(',')}`,class:name===(reliefHovered||state.region)?'is-active':''}));
  }
 }
