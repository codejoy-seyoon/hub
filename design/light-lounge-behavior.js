 const loungeStages={
  start:{label:'나의 다음 활동 · WELCOME',title:'첫 만남이,<br>좋은 시작이 되도록.',copy:'BNI를 알아가고 첫 미팅을 준비하세요.<br>새로운 멤버의 시작을 함께합니다.',primary:'첫 활동 준비하기',service:'Welcome',preview:'Welcome에서 BNI 활동을 익힌 뒤 첫 교육으로 이어집니다.',oneLabel:'준비가 되었다면',one:'첫 교육 찾아보기',oneService:'트레이닝',onePreview:'기존 HUB 홈을 활용한 트레이닝 홈에서 첫 교육을 찾습니다.',twoLabel:'곁에 두면 좋은',two:'멤버 자료 살펴보기',twoService:'자료실',twoPreview:'자료실에서 활동에 필요한 자료를 확인합니다.'},
  grow:{label:'나의 다음 활동 · TRAINING',title:'배운 만큼,<br>연결의 폭도 넓게.',copy:'지금 필요한 교육을 찾고,<br>배운 내용을 다음 만남에서 실천하세요.',primary:'나에게 맞는 교육 찾기',service:'트레이닝',preview:'트레이닝에서 교육을 찾은 뒤 자료와 모임으로 이어집니다.',oneLabel:'배움을 실천으로',one:'실천 자료 찾아보기',oneService:'자료실',onePreview:'자료실에서 교육 내용을 실천할 도구를 찾습니다.',twoLabel:'새로운 연결로',two:'함께할 행사 찾기',twoService:'행사·모임',twoPreview:'행사에서 새로운 멤버와 연결됩니다.'}
 };
 function renderLounge(){
  const data=loungeStages[state.stage]||loungeStages.start;
  root.querySelectorAll('[data-lounge-stage]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.loungeStage===state.stage)));
  $('#light-next-label').textContent=data.label;$('#light-next-title').innerHTML=data.title;$('#light-next-copy').innerHTML=data.copy;
  const setButton=(selector,text,service,preview)=>{const button=$(selector);button.querySelector('span').textContent=text;button.dataset.service=service;button.dataset.preview=preview;};
  setButton('#light-next-primary',data.primary,data.service,data.preview);
  $('#light-related-one-label').textContent=data.oneLabel;setButton('#light-related-one',data.one,data.oneService,data.onePreview);
  $('#light-related-two-label').textContent=data.twoLabel;setButton('#light-related-two',data.two,data.twoService,data.twoPreview);
 }
 root.querySelectorAll('[data-lounge-stage]').forEach(button=>button.addEventListener('click',()=>{state.stage=button.dataset.loungeStage;renderLounge();$('#one-service-feedback').hidden=true;save();}));
 function syncNationalLeaders(){
  const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
  const scale=Math.min(width/430,height/470),offsetX=(width-430*scale)/2,offsetY=(height-470*scale)/2;
  nationalSvg.querySelectorAll('.one-region-mark').forEach(mark=>{const point=nationalPositions[mark.dataset.area],circle=mark.querySelector('circle'),line=mark.querySelector('path');if(!point||!circle||!line)return;const x=(point[0]/430*width-offsetX)/scale,y=(point[1]/470*height-offsetY)/scale;line.setAttribute('d',`M${circle.getAttribute('cx')},${circle.getAttribute('cy')} L${x},${y}`);});
 }
