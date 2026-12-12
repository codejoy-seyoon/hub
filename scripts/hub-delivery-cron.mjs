export default {
  async scheduled(_event,env){
    if(!env.HUB_DISPATCH_TOKEN||env.HUB_DISPATCH_TOKEN.length<32)throw new Error('발송 인증 설정 누락');
    let review=0;
    for(let i=0;i<40;i++){
      const response=await env.HUB.fetch('https://hub.bnikorea.com/api/notifications/dispatch',{
        method:'POST',redirect:'manual',
        headers:{authorization:'Bearer '+env.HUB_DISPATCH_TOKEN,'x-hub-collect':i===0?'1':'0'},
      });
      if(!response.ok)throw new Error('발송 처리 실패 '+response.status);
      const result=await response.json();
      review+=result.review;
      if(!result.more)break;
    }
    if(review)console.warn('발송 결과 확인 필요',review);
  },
};
