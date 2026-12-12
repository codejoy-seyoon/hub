import { getHubAccess } from '@/lib/auth/hub-access';
import OneHeader from './OneHeader';
import { isHubPwaEnabled } from '@/lib/pwa/config';

// The real adapter is still unconfigured. Never substitute browser state,
// query strings, or preview profiles for an authenticated member.
export default async function HubHeader() {
  const access = await getHubAccess();
  return <OneHeader member={access.allowed ? (access.profile ?? { name: '' }) : null} showInstall={isHubPwaEnabled()} />;
}
