export type InstallPlatform = 'ios' | 'in-app' | 'android' | 'mac-safari' | 'desktop';
export function installPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  if (/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(|; wv\)/i.test(userAgent)) return 'in-app';
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  if (/Macintosh/i.test(userAgent) && /Safari/i.test(userAgent) && !/Chrome|Edg/i.test(userAgent)) return 'mac-safari';
  return 'desktop';
}

// iPadOS can present a desktop user agent. Home Screen mode and push support
// are separate: a regular iOS browser must open the Home Screen app first.
export function pushEnvironment(ua:string,touches:number,standalone:boolean,capable:boolean) {
  const platform=installPlatform(ua,touches);
  const android=/Android/i.test(ua);
  const ios=platform==='ios'||(platform==='in-app'&&/iPhone|iPad|iPod|Macintosh/i.test(ua));
  const device=ios?(/iPhone|iPod/i.test(ua)?'아이폰':'아이패드'):android?'안드로이드':'PC';
  if(!standalone&&platform==='in-app'&&ios)return {device,action:'safari'} as const;
  if(!standalone&&ios)return {device,action:'home'} as const;
  if(android&&!standalone&&(platform==='in-app'||(!capable&&!/Chrome\/\d+.*Safari\//i.test(ua))))
    return {device,action:'chrome'} as const;
  return {device,action:capable?'subscribe':'unsupported'} as const;
}

// Keep the destination on this origin; never pass account details in the intent.
export function installationBrowserLink(userAgent: string, origin: string, path:'/install'|'/notifications'='/install'): {href:string; browser:string} | null {
  const url=new URL(path,origin);
  if(url.protocol!=='https:' && !(url.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))return null;
  if(/Android/i.test(userAgent)){
    const fallback=new URL(path+'?browser=unavailable',url.origin);
    return {browser:'Chrome',href:`intent://${url.host}${url.pathname}#Intent;scheme=${url.protocol.slice(0,-1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(fallback.href)};end`};
  }
  if(/Windows NT/i.test(userAgent)&&!/Edg\//i.test(userAgent))return {browser:'Microsoft Edge',href:`microsoft-edge:${url.href}`};
  return null;
}
