import {
  addDaysToYmd,
  formatUtcIsoToTpeDateTime,
  formatUtcIsoToTpeHm,
  todayTpeYmd,
} from '@/core/utils/date'

import { MEAL_TYPE_LABELS } from '../constants/mealSession'
import type { CustomerMealSessionRead, CustomerMenuEntryRead } from '../types'

export interface CustomerSessionDisplay {
  serviceDate: string
  dayLabel: '今天' | '明天' | null
  mealType: string
  pickupWindow: string
  orderCutoff: string
}

/** 供餐日是台北曆日，以 UTC 欄位計算星期，避免裝置時區影響。 */
export function formatCustomerSession(session: CustomerMealSessionRead): CustomerSessionDisplay {
  const [year, month, day] = session.service_date.split('-').map(Number) as [number, number, number]
  const weekday = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][
    new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  ]
  const today = todayTpeYmd()
  const dayLabel =
    session.service_date === today
      ? '今天'
      : session.service_date === addDaysToYmd(today, 1)
        ? '明天'
        : null
  return {
    serviceDate: `${month}月${day}日 (${weekday})`,
    dayLabel,
    mealType: MEAL_TYPE_LABELS[session.meal_type],
    pickupWindow: `${formatUtcIsoToTpeHm(session.pickup_start_at)}–${formatUtcIsoToTpeHm(session.pickup_end_at)}`,
    orderCutoff: formatUtcIsoToTpeDateTime(session.order_cutoff_at),
  }
}

export function customerMenuEntryStatus(
  entry: Pick<CustomerMenuEntryRead, 'is_open_for_new' | 'available_qty'>,
): string {
  if (!entry.is_open_for_new) return '已停止供應'
  if (entry.available_qty === 0) return '已售完'
  return `剩 ${entry.available_qty} 份`
}
