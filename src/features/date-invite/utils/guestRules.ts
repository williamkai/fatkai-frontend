import type { DateInviteGuestStatus, DateInviteStatus } from '../types'

/** 後端規則：邀請定案後，已回覆（responded）或已確認（confirmed）的受邀者不可移除（回 400）。 */
export function canRemoveGuest(
  inviteStatus: DateInviteStatus,
  guestStatus: DateInviteGuestStatus,
): boolean {
  if (inviteStatus !== 'finalized') return true
  return guestStatus !== 'responded' && guestStatus !== 'confirmed'
}
