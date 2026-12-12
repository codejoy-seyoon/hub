import { getHubSession } from '@/lib/auth/hub-session-server';
import OneHeader from './OneHeader';
import { isHubPwaEnabled } from '@/lib/pwa/config';

// Login identity and formal membership are separate: Pay customers can read
// their inbox; member-only resources still pass getHubAccess independently.
export default async function HubHeader() {
  const session = await getHubSession();
  return <OneHeader member={session?.profile??null} showInstall={isHubPwaEnabled()} />;
}
