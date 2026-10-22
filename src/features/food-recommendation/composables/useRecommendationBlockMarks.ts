import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { recommendationBlocklistAPI } from '../api'
import { BLOCKLIST_BATCH_MAX } from '../constants'
import type { RecommendationFoodCard } from '../types'

export interface UseRecommendationBlockMarksReturn {
  /** 已標記「不再推薦」、尚未送出的食物 ID（保留標記順序） */
  markedIds: Ref<number[]>
  /** 本次抽屜已成功加入黑名單的食物 ID；畫面據此隱藏，不必重新搜尋 */
  blockedIds: Ref<ReadonlySet<number>>
  isSubmitting: Ref<boolean>
  /** 離線時無法送出 */
  isOffline: ComputedRef<boolean>
  /** 已標滿單次批次上限，其餘食物不可再標記 */
  isLimitReached: ComputedRef<boolean>
  toggleMark: (card: RecommendationFoodCard) => void
  clearMarks: () => void
  /** 把所有標記一次批次加入黑名單；成功回 true 並清空標記 */
  submitMarks: () => Promise<boolean>
}

export function useRecommendationBlockMarks(): UseRecommendationBlockMarksReturn {
  const { isOnline } = useOnlineStatus()
  const markedIds = ref<number[]>([])
  const blockedIds = ref<ReadonlySet<number>>(new Set())
  const isSubmitting = ref(false)

  const isOffline = computed(() => !isOnline.value)
  const isLimitReached = computed(() => markedIds.value.length >= BLOCKLIST_BATCH_MAX)

  function toggleMark(card: RecommendationFoodCard): void {
    if (markedIds.value.includes(card.food_id)) {
      markedIds.value = markedIds.value.filter((id) => id !== card.food_id)
      return
    }
    if (isLimitReached.value) {
      ElMessage.warning(`一次最多標記 ${BLOCKLIST_BATCH_MAX} 樣，請先加入黑名單再繼續`)
      return
    }
    markedIds.value = [...markedIds.value, card.food_id]
  }

  const clearMarks = (): void => {
    markedIds.value = []
  }

  async function submitMarks(): Promise<boolean> {
    if (markedIds.value.length === 0 || isSubmitting.value || isOffline.value) return false
    const ids = [...markedIds.value]
    isSubmitting.value = true
    try {
      const response = await recommendationBlocklistAPI.addMany(ids)
      if (!response.result) {
        ElMessage.error(response.message || '加入黑名單失敗')
        return false
      }
      blockedIds.value = new Set([...blockedIds.value, ...ids])
      markedIds.value = []
      ElMessage.success(`已將 ${ids.length} 樣加入黑名單，之後不會再推薦`)
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '加入黑名單失敗')
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    markedIds,
    blockedIds,
    isSubmitting,
    isOffline,
    isLimitReached,
    toggleMark,
    clearMarks,
    submitMarks,
  }
}
