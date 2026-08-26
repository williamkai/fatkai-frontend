import { GRANULARITY_DAYS, type LifeCalculatorGranularity } from '../constants'
import type { LifeGoal } from '../types'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** 目標日期距生日的格子索引（跟 usePersonLifeStats 用同一套換算，兩邊粒度一致才會對齊） */
export function goalUnitIndex(
  birthday: string,
  targetDate: string,
  granularity: LifeCalculatorGranularity,
): number {
  const birthTime = new Date(birthday).getTime()
  const targetTime = new Date(targetDate).getTime()
  const unitMs = GRANULARITY_DAYS[granularity] * MS_PER_DAY
  return Math.round((targetTime - birthTime) / unitMs)
}

/** 依目前選到的人跟粒度，把有 target_date 且綁定這個人的目標，換算成「格子索引 → 目標清單」。
 * `totalUnits` 為時間軸格子總數（見 usePersonLifeStats），超出範圍的目標索引會被排除，
 * 避免產生 displayCells 抓不到、悄悄消失卻不報錯的無效索引。 */
export function buildGoalUnitMarkers(
  goals: LifeGoal[],
  personId: number,
  birthday: string,
  granularity: LifeCalculatorGranularity,
  totalUnits: number,
): Map<number, LifeGoal[]> {
  const map = new Map<number, LifeGoal[]>()
  for (const goal of goals) {
    if (goal.person_id !== personId || !goal.target_date) continue
    const index = goalUnitIndex(birthday, goal.target_date, granularity)
    if (index < 0 || index >= totalUnits) continue
    const existing = map.get(index)
    if (existing) {
      existing.push(goal)
    } else {
      map.set(index, [goal])
    }
  }
  return map
}
