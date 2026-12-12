export type InstallPlatform = 'ios' | 'in-app' | 'android' | 'mac-safari' | 'desktop';
export function installPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  if (/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(|; wv\)/i.test(userAgent)) return 'in-app';
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  if (/Macintosh/i.test(userAgent) && /Safari/i.test(userAgent) && !/Chrome|Edg/i.test(userAgent)) return 'mac-safari';
  return 'desktop';
}

// This opens a capable browser; it does not claim that an app was installed.
export function installationBrowserLink(userAgent: string, origin: string): {href:string; browser:string} | null {
  const url=new URL('/install',origin);
  if(url.protocol!=='https:' && !(url.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))return null;
  if(/Android/i.test(userAgent)){
    const fallback=new URL('/install?browser=unavailable',url.origin);
    return {browser:'Chrome',href:`intent://${url.host}${url.pathname}#Intent;scheme=${url.protocol.slice(0,-1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(fallback.href)};end`};
  }
  if(/Windows NT/i.test(userAgent)&&!/Edg\//i.test(userAgent))return {browser:'Microsoft Edge',href:`microsoft-edge:${url.href}`};
  return null;
}
