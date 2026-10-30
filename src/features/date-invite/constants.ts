import type {
  DateInviteCuteMainStepAction,
  DateInviteGuestStatus,
  DateInviteStatus,
  DateInviteStyle,
  DateInviteTimePeriod,
} from './types'

/** 後端 `selected_time_slots` 的 max_length */
export const MAX_SELECTED_TIME_SLOTS = 10

export const DATE_INVITE_STATUS_LABEL: Record<DateInviteStatus, string> = {
  open: '收集回覆中',
  finalized: '已定案',
}

export const DATE_INVITE_STYLE_LABEL: Record<DateInviteStyle, string> = {
  normal: '一般',
  cute: '特殊可愛',
}

export const DATE_INVITE_STYLE_OPTIONS: { value: DateInviteStyle; label: string }[] = [
  { value: 'normal', label: '一般（直接選擇送出）' },
  { value: 'cute', label: '特殊可愛（對話式分步詢問）' },
]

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

/** cute 風格固定視覺（粉色可愛系），CuteStepCard／CuteResponseSummary／訪客端快速編輯共用 */
export const CUTE_CARD_CLASS =
  'rounded-3xl p-5 border bg-gradient-to-br from-pink-50 to-rose-50 dark:from-pink-950/30 dark:to-rose-950/20 border-pink-200 dark:border-pink-800'

export const CUTE_MAIN_STEP_ACTION_OPTIONS: {
  value: DateInviteCuteMainStepAction
  label: string
}[] = [
  { value: 'message', label: '文字訊息' },
  { value: 'select_location', label: '選地點' },
  { value: 'select_time', label: '選時段' },
]
