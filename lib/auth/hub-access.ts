import 'server-only';
import { authorizeHubRequest, type HubPermission } from './hub-policy';

// Integration is intentionally closed until the real Pay session exchange and
// current membership/role adapter are configured and verified. Store's database
// credentials and Supabase project name are NOT proof of Pay membership.
export function getHubAccess(required: HubPermission = 'hub.member') {
  return authorizeHubRequest(null, required);
}
