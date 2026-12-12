// Android가 앱을 복원할 때 첫 화면과 실제 인증 상태가 다를 수 있다.
// 로그인 정보를 로컬에 복제하지 않고 현재 브라우저의 쿠키로 다시 확인한다.
export async function checkAppSession(signal:AbortSignal,send:typeof fetch=fetch) {
  for(let attempt=0;attempt<2;attempt++){
    if(signal.aborted)return 'cancelled';
    try{
      const response=await send('/api/auth/session',{
        signal,credentials:'same-origin',cache:'no-store',redirect:'error',
      });
      if(signal.aborted)return 'cancelled';
      if(response.status===204)return 'active';
      if(response.status===401&&attempt===1)return 'signed-out';
      if(response.status===403)return 'signed-out';
      if(response.status===429)return 'unavailable';
    }catch{if(signal.aborted)return 'cancelled';}
    if(attempt===0)await new Promise(resolve=>setTimeout(resolve,600));
  }
  return 'unavailable';
}
