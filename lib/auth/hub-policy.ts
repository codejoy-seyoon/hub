import { z } from 'zod';

// Optional display data supplied by the same trusted Pay adapter as membership.
// A missing or invalid photo/profile must not change membership eligibility.
export const hubMemberProfileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  photoUrl: z.string().url().startsWith('https://').nullable().optional().catch(null),
});
export type HubMemberProfile = z.infer<typeof hubMemberProfileSchema>;

// Pay's real fields must be normalized by a trusted server adapter, never by a
// browser form. This is an integration contract, not the current Bubble schema.
export const payMemberSchema = z.object({
  payUserId: z.string().min(1),
  accountStatus: z.enum(['active', 'disabled', 'deleted']),
  applicationStatus: z.enum(['not_submitted', 'submitted']),
  membershipPaymentStatus: z.enum(['unpaid', 'paid', 'cancelled', 'partially_refunded', 'refunded']),
  membershipStatus: z.enum(['pending', 'active', 'cancelled', 'refunded', 'withdrawn', 'expired']),
  executiveMember: z.boolean(),
  revision: z.number().int().nonnegative(),
  profile: hubMemberProfileSchema.optional().catch(undefined),
}).strict();

export type PayMember = z.infer<typeof payMemberSchema>;
export type HubPermission = 'hub.member' | 'hub.executive';
export type DenialReason = 'integration_unavailable' | 'login_required' | 'session_expired' |
  'verification_unavailable' | 'invalid_record' | 'identity_mismatch' | 'account_inactive' |
  'membership_revoked' | 'application_required' | 'payment_required' | 'membership_pending' |
  'permission_required';
export type HubAccess =
  | { allowed: true; payUserId: string; revision: number; permissions: HubPermission[]; profile?: HubMemberProfile }
  | { allowed: false; reason: DenialReason; permissions: [] };

const deny = (reason: DenialReason): HubAccess => ({ allowed: false, reason, permissions: [] });

/** Evaluate the latest membership record for an already verified Pay identity. */
export function decideHubAccess(payUserId: string, value: unknown, required: HubPermission = 'hub.member'): HubAccess {
  if (!payUserId) return deny('login_required');
  const parsed = payMemberSchema.safeParse(value);
  if (!parsed.success) return deny('invalid_record');
  const member = parsed.data;
  if (member.payUserId !== payUserId) return deny('identity_mismatch');
  if (member.accountStatus !== 'active') return deny('account_inactive');
  if (['cancelled', 'refunded', 'withdrawn', 'expired'].includes(member.membershipStatus) ||
      ['cancelled', 'partially_refunded', 'refunded'].includes(member.membershipPaymentStatus)) return deny('membership_revoked');
  if (member.applicationStatus !== 'submitted') return deny('application_required');
  if (member.membershipPaymentStatus !== 'paid') return deny('payment_required');
  if (member.membershipStatus !== 'active') return deny('membership_pending');
  const permissions: HubPermission[] = ['hub.member'];
  if (member.executiveMember) permissions.push('hub.executive');
  if (!permissions.includes(required)) return deny('permission_required');
  return { allowed: true, payUserId, revision: member.revision, permissions, ...(member.profile ? { profile: member.profile } : {}) };
}

export interface PayAuthority {
  // Validate a server-issued session; never trust a client-supplied user ID/role.
  verifySession(): Promise<{ payUserId: string; expiresAt: string } | null>;
  // Authoritative, uncached read. Browser cache/JWT roles/old webhook payloads
  // are not a substitute: cancellation must apply while a session is still open.
  readCurrentMember(payUserId: string): Promise<unknown>;
}

/** Shared entry for every protected page, API operation and attachment request. */
export async function authorizeHubRequest(authority: PayAuthority | null, required: HubPermission = 'hub.member', now = Date.now()): Promise<HubAccess> {
  if (!authority) return deny('integration_unavailable');
  try {
    const session = await authority.verifySession();
    if (!session?.payUserId) return deny('login_required');
    const expiry = Date.parse(session.expiresAt);
    if (!Number.isFinite(now) || !Number.isFinite(expiry) || expiry <= now) return deny('session_expired');
    const member = await authority.readCurrentMember(session.payUserId);
    return decideHubAccess(session.payUserId, member, required);
  } catch {
    return deny('verification_unavailable');
  }
}
