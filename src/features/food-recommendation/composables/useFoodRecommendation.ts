import type { ComputedRef, Ref } from 'vue'

import { SystemModuleCode } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { useDietLog } from '@/features/diet-log/composables/useDietLog'
import { useAuthStore } from '@/stores/auth'
import { foodRecommendationAPI } from '../api'
import { DEFAULT_RECOMMENDATION_REQUEST, RANGE_DEFAULTS, RANGE_NUTRIENTS } from '../constants'
import type {
  FoodRecommendationRequest,
  FoodRecommendationResult,
  RangeInputs,
  RangeMode,
  RangeNutrient,
  RemainingAmounts,
} from '../types'
import { buildNutrientRanges, computeRange } from '../utils/range'

export interface UseFoodRecommendationReturn {
  /** 最近一次成功的搜尋結果；尚未搜尋或搜尋失敗時為 null */
  result: Ref<FoodRecommendationResult | null>
  /** 產生 result 的那次請求，畫面用它對應 template_index */
  request: Ref<FoodRecommendationRequest>
  isLoading: Ref<boolean>
  /** 四個營養素目前的 Range Mode 與可編輯的 min／max */
  rangeInputs: Ref<RangeInputs>
  /** 下限大於上限等前端驗證錯誤；非空時 `search` 不會送出請求 */
  rangeErrors: ComputedRef<Partial<Record<RangeNutrient, string>>>
  /** 剩餘量 ≤ 0 的營養素，畫面顯示「今天已達標」 */
  depletedNutrients: ComputedRef<Record<RangeNutrient, boolean>>
  setRangeMode: (nutrient: RangeNutrient, mode: RangeMode) => void
  setRangeBound: (nutrient: RangeNutrient, bound: 'min' | 'max', value: number | null) => void
  search: () => Promise<void>
}

const EMPTY_REMAINING: RemainingAmounts = {
  calories: null,
  protein: null,
  fat: null,
  carbohydrates: null,
}

function createInitialInputs(): RangeInputs {
  return {
    calories: { mode: RANGE_DEFAULTS.calories.mode, min: null, max: null },
    protein: { mode: RANGE_DEFAULTS.protein.mode, min: null, max: null },
    fat: { mode: RANGE_DEFAULTS.fat.mode, min: null, max: null },
    carbohydrates: { mode: RANGE_DEFAULTS.carbohydrates.mode, min: null, max: null },
  }
}

export function useFoodRecommendation(): UseFoodRecommendationReturn {
  const result = ref<FoodRecommendationResult | null>(null)
  const request = ref<FoodRecommendationRequest>(DEFAULT_RECOMMENDATION_REQUEST)
  const isLoading = ref(false)

  // 沒有 DIET_LOG（或缺 BODY_METRIC，後端 dashboard 兩者皆要求）就不呼叫，剩餘量維持空白由使用者手填
  const authStore = useAuthStore()
  const canReadRemaining =
    authStore.hasModule(SystemModuleCode.DIET_LOG) &&
    authStore.hasModule(SystemModuleCode.BODY_METRIC)
  const dietLog = canReadRemaining ? useDietLog() : null

  const remaining = computed<RemainingAmounts>(() => {
    const comparison = dietLog?.dashboard.value?.nutrition_target_comparison
    if (!comparison) return EMPTY_REMAINING
    return {
      calories: comparison.calories.remaining,
      protein: comparison.protein.remaining,
      fat: comparison.fat.remaining,
      carbohydrates: comparison.carbs.remaining,
    }
  })

  const rangeInputs = ref<RangeInputs>(createInitialInputs())
  // 使用者手改過 min／max 的營養素，剩餘量更新時不再覆蓋
  const editedNutrients = new Set<RangeNutrient>()

  const prefill = (nutrient: RangeNutrient): void => {
    const input = rangeInputs.value[nutrient]
    const { min, max } = computeRange(
      remaining.value[nutrient],
      input.mode,
      RANGE_DEFAULTS[nutrient].tolerance,
    )
    input.min = min
    input.max = max
  }

  watch(
    remaining,
    () => {
      for (const { key } of RANGE_NUTRIENTS) {
        if (!editedNutrients.has(key)) prefill(key)
      }
    },
    { immediate: true },
  )

  const setRangeMode = (nutrient: RangeNutrient, mode: RangeMode): void => {
    rangeInputs.value[nutrient].mode = mode
    editedNutrients.delete(nutrient)
    prefill(nutrient)
  }

  const setRangeBound = (
    nutrient: RangeNutrient,
    bound: 'min' | 'max',
    value: number | null,
  ): void => {
    rangeInputs.value[nutrient][bound] = value
    editedNutrients.add(nutrient)
  }

  const builtRanges = computed(() => buildNutrientRanges(rangeInputs.value))
  const rangeErrors = computed(() => builtRanges.value.errors)

  const depletedNutrients = computed(() => {
    const flags = { calories: false, protein: false, fat: false, carbohydrates: false }
    for (const { key } of RANGE_NUTRIENTS) {
      const value = remaining.value[key]
      flags[key] = rangeInputs.value[key].mode !== 'none' && value !== null && value <= 0
    }
    return flags
  })

  const search = async (): Promise<void> => {
    if (isLoading.value) return
    if (Object.keys(rangeErrors.value).length > 0) return
    isLoading.value = true
    try {
      const body: FoodRecommendationRequest = {
        ...DEFAULT_RECOMMENDATION_REQUEST,
        nutrient_ranges: builtRanges.value.ranges,
      }
      const res = await foodRecommendationAPI.recommend(body)
      if (!res.result || !res.data) {
        ElMessage.error(res.message || '搜尋搭配失敗')
        return
      }
      request.value = body
      result.value = res.data
    } catch (error) {
      showComposableApiErrorToast(error, '搜尋搭配失敗')
    } finally {
      isLoading.value = false
    }
  }

  return {
    result,
    request,
    isLoading,
    rangeInputs,
    rangeErrors,
    depletedNutrients,
    setRangeMode,
    setRangeBound,
    search,
  }
}
