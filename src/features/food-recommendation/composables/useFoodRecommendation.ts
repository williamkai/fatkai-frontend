import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { foodRecommendationAPI } from '../api'
import { DEFAULT_RECOMMENDATION_REQUEST } from '../constants'
import type { FoodRecommendationRequest, FoodRecommendationResult } from '../types'

export interface UseFoodRecommendationReturn {
  /** 最近一次成功的搜尋結果；尚未搜尋或搜尋失敗時為 null */
  result: Ref<FoodRecommendationResult | null>
  /** 產生 result 的那次請求，畫面用它對應 template_index */
  request: Ref<FoodRecommendationRequest>
  isLoading: Ref<boolean>
  search: () => Promise<void>
}

export function useFoodRecommendation(): UseFoodRecommendationReturn {
  const result = ref<FoodRecommendationResult | null>(null)
  const request = ref<FoodRecommendationRequest>(DEFAULT_RECOMMENDATION_REQUEST)
  const isLoading = ref(false)

  const search = async (): Promise<void> => {
    if (isLoading.value) return
    isLoading.value = true
    try {
      const res = await foodRecommendationAPI.recommend(request.value)
      if (!res.result || !res.data) {
        ElMessage.error(res.message || '搜尋搭配失敗')
        return
      }
      result.value = res.data
    } catch (error) {
      showComposableApiErrorToast(error, '搜尋搭配失敗')
    } finally {
      isLoading.value = false
    }
  }

  return { result, request, isLoading, search }
}
