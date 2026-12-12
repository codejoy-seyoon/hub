import { getHubViewer } from '@/lib/auth/hub-viewer';
import OneHeader from './OneHeader';
import { isHubPwaEnabled } from '@/lib/pwa/config';

// Login identity and formal membership are separate: Pay customers can read
// their inbox; member-only resources still pass getHubAccess independently.
export default async function HubHeader() {
  const session = await getHubViewer();
  return <OneHeader member={session?.profile??null} trial={session?.trial} separatePay={session?.separatePay} showInstall={isHubPwaEnabled()} />;
}
