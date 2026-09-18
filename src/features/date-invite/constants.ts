import type { DateInviteGuestStatus, DateInviteStatus, DateInviteTimePeriod } from './types'

export const DATE_INVITE_STATUS_LABEL: Record<DateInviteStatus, string> = {
  open: '收集回覆中',
  finalized: '已定案',
}

export const GUEST_STATUS_LABEL: Record<DateInviteGuestStatus, string> = {
  pending: '尚未填寫',
  responded: '已填寫',
  confirmed: '確認出席',
  withdrawn: '不參加',
}

export const TIME_PERIOD_OPTIONS: { value: DateInviteTimePeriod; label: string }[] = [
  { value: 'full_day', label: '全天' },
  { value: 'morning', label: '上午' },
  { value: 'afternoon', label: '下午' },
  { value: 'evening', label: '晚上' },
]

export const TIME_PERIOD_LABEL: Record<DateInviteTimePeriod, string> = {
  full_day: '全天',
  morning: '上午',
  afternoon: '下午',
  evening: '晚上',
}
