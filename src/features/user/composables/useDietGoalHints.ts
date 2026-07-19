import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import type { BodyGoalType } from '../types'

export interface UseDietGoalHintsOptions {
  /** onboarding 必填；個人設定頁為選填 */
  targetWeightRequired?: boolean
}

export interface UseDietGoalHintsReturn {
  calorieOffsetHint: ComputedRef<string>
  targetWeightHint: ComputedRef<string>
}

export function useDietGoalHints(
  goalType: MaybeRefOrGetter<BodyGoalType | null | undefined>,
  options: UseDietGoalHintsOptions = {},
): UseDietGoalHintsReturn {
  const { targetWeightRequired = false } = options

  const calorieOffsetHint = computed(() => {
    switch (toValue(goalType)) {
      case 'cut':
        return '減脂通常建議設定負值，例如 -250；仍可依個人計畫自行調整。'
      case 'bulk':
        return '增肌通常建議設定正值，例如 250；仍可依個人計畫自行調整。'
      default:
        return '維持通常建議設定 0；也可依個人計畫微調。'
    }
  })

  const targetWeightHint = computed(() => {
    switch (toValue(goalType)) {
      case 'cut':
        return '減脂目標：建議設定低於目前體重的目標值'
      case 'bulk':
        return '增肌目標：建議設定高於目前體重的目標值'
      default:
        return targetWeightRequired
          ? '維持目標：請填寫欲維持的體重'
          : '維持目標：可選填欲維持的體重'
    }
  })

  return { calorieOffsetHint, targetWeightHint }
}
