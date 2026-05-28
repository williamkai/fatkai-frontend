import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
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
        return '減脂請填「負數」：例如 -250 表示每日少 250 kcal。若填 +250 會變成增熱，與減脂相反。'
      case 'bulk':
        return '增肌請填「正數」：例如 300 表示每日多 300 kcal。'
      default:
        return '維持請填 0；若要微調，負值＝少吃、正值＝多吃。'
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
