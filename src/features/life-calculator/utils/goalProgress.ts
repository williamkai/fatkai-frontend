import { tpeWallClockAsLocalDate } from '@/core/utils/date'
import type { LifeGoal } from '../types'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** 目標日期距今天數（今天=0，未到=正數，已過=負數），依日曆日比較，忽略時分秒 */
export function daysUntil(dateStr: string): number {
  const parts = dateStr.split('-')
  const target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
  // 「今天」以台北曆日為準
  const now = tpeWallClockAsLocalDate()
  now.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - now.getTime()) / MS_PER_DAY)
}

export function formatDaysUntilLabel(days: number): string {
  if (days > 0) return `還有 ${days} 天`
  if (days === 0) return '就是今天'
  return `已過期 ${Math.abs(days)} 天`
}

export interface GoalQuantityProgress {
  percent: number
  remainingQuantity: number
  /** null 代表沒有設定目標日期，算不出配速 */
  weeklyPace: number | null
}

/** 目標有量化欄位時才回傳；沒有量化就回傳 null，呼叫端改顯示單純倒數。 */
export function computeGoalQuantityProgress(goal: LifeGoal): GoalQuantityProgress | null {
  if (goal.target_quantity == null || goal.current_quantity == null || goal.target_quantity <= 0) {
    return null
  }

  const percent = Math.min(
    Math.round((goal.current_quantity / goal.target_quantity) * 1000) / 10,
    100,
  )
  const remainingQuantity = Math.max(goal.target_quantity - goal.current_quantity, 0)

  let weeklyPace: number | null = null
  if (goal.target_date && remainingQuantity > 0) {
    const remainingDays = daysUntil(goal.target_date)
    if (remainingDays > 0) {
      weeklyPace = Math.ceil(remainingQuantity / (remainingDays / 7))
    }
  }

  return { percent, remainingQuantity, weeklyPace }
}
