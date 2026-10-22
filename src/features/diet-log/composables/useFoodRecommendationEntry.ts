import type { ComputedRef } from 'vue'

import { SystemModuleCode } from '@/core/types'

export interface UseFoodRecommendationEntryReturn {
  canRecommend: ComputedRef<boolean>
}

/** 飲食紀錄頁「幫我推薦」入口的顯示條件：與推薦頁路由守衛同為 FOOD_RECOMMENDATION 模組。 */
export function useFoodRecommendationEntry(): UseFoodRecommendationEntryReturn {
  const authStore = useAuthStore()
  const canRecommend = computed(() => authStore.hasModule(SystemModuleCode.FOOD_RECOMMENDATION))

  return { canRecommend }
}
