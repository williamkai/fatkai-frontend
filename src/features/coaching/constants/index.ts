import type { InvitationStatus } from '../types'

/** ISO 星期（週一=1）顯示用短名 */
export const WEEKDAY_SHORT_LABEL: Record<number, string> = {
  1: '一',
  2: '二',
  3: '三',
  4: '四',
  5: '五',
  6: '六',
  7: '日',
}

export const INVITATION_STATUS_LABEL: Record<InvitationStatus, string> = {
  pending: '待接受',
  accepted: '已接受',
  revoked: '已撤銷',
  expired: '已過期',
}

export const INVITATION_STATUS_TAG_TYPE: Record<
  InvitationStatus,
  'primary' | 'success' | 'info' | 'warning'
> = {
  pending: 'primary',
  accepted: 'success',
  revoked: 'info',
  expired: 'warning',
}
