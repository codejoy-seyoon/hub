// 로그인 후에는 서버가 아는 목적지로만 돌아간다. URL과 회원번호를 입력으로 받지 않는다.
const paths = {
  notifications: '/notifications',
  settings: '/account/settings',
  library: '/library',
  orders: '/orders',
  store: '/store',
  event: '/event',
  news:'/training/news',
  schedule:'/training/schedule',
  training: '/training',
  spaces: '/spaces',
  ebook: '/ebook',
  reserve: '/reserve',
  guide: '/guide',
  challenge: '/challenge',
  hub: '/',
  pay: 'https://pay.bnikorea.com/',
} as const;
export type HubDestination = keyof typeof paths;

export function destinationKey(value: unknown): HubDestination {
  return typeof value === 'string' && Object.hasOwn(paths, value)
    ? value as HubDestination : 'notifications';
}
export function afterLogin(value: unknown) {
  return paths[destinationKey(value)];
}

// Hub에 같은 서비스가 있는 경우에만 현재 로그인 상태를 그대로 사용한다.
export const hotfixPay='https://pay.bnikorea.com/version-43r02';
export function servicePath(href: string, signedIn: boolean, trial = false) {
  if (signedIn && trial && href === paths.pay) return hotfixPay+'/';
  if (href === 'https://store.bnikorea.com') return paths.store;
  if (href === 'https://event.bnikorea.com') return paths.event;
  if (href === 'https://www.guardian-bnikorea.com') return paths.challenge;
  return href;
}

// 로그인 후에는 허용된 서비스 주소만 사용한다. 외부 복귀 주소는 받지 않는다.
export function loginFrom(pathname:string) {
  for (const [key,path] of Object.entries(paths)) {
    if (path.startsWith('/') && path!=='/' && (pathname===path || pathname.startsWith(path+'/'))) return '/member?to='+key;
  }
  return '/member';
}
