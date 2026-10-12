import { roundHalfUp } from '@/core/utils/numeric'

/** 進度顯示共用 HALF_UP；不改變原本未達與超標的資料值。 */
export function roundProgressPercent(value: number): number {
  return roundHalfUp(value, 0)
}

/** 進度條限制在 0～100，限額為 0 時維持原本的 0%。 */
export function computeProgressPercent(current: number, target: number): number {
  if (!target) return 0
  return Math.min(100, Math.max(0, roundProgressPercent((current / target) * 100)))
}
