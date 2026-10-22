import type { Ref } from 'vue'

import { useBaseList } from '@/composables/useBaseList'
import { useDebouncedCallback } from '@/composables/useDebouncedCallback'
import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { foodItemAPI } from '@/features/food-library/api'
import type { FoodItem, FoodQueryParams } from '@/features/food-library/types'
import { recommendationBlocklistAPI } from '../api'
import { BLOCKLIST_SEARCH_PAGE_SIZE } from '../constants'

export interface UseRecommendationBlocklistSearchReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
  foodList: Ref<FoodItem[]>
  total: Ref<number>
  queryParams: FoodQueryParams
  /** 已輸入關鍵字才會查詢；空白時畫面顯示提示而不是整份食物庫 */
  hasKeyword: Ref<boolean>
  onKeywordInput: (value: string) => void
  clearKeyword: () => void
  changePage: (page: number) => void
  /** 本次頁面已成功加入黑名單的食物 ID */
  addedIds: Ref<ReadonlySet<number>>
  isAdded: (foodId: number) => boolean
  addingId: Ref<number | null>
  /** 離線時無法加入 */
  isOffline: Ref<boolean>
  addToBlocklist: (food: FoodItem) => Promise<boolean>
}

/** 黑名單只收公開食物，所以搜尋範圍固定為公開食物；加入需連線，不走本機鏡像 */
export function useRecommendationBlocklistSearch(): UseRecommendationBlocklistSearchReturn {
  const { isOnline } = useOnlineStatus()
  const isOffline = computed(() => !isOnline.value) as unknown as Ref<boolean>

  const {
    list: foodList,
    total,
    queryParams,
    isLoading,
    loadError,
    fetchData,
    changePage,
  } = useBaseList<FoodItem, FoodQueryParams>(
    {
      // 關鍵字為空時不打 API、直接回空頁：呼叫 fetchData 會讓 useBaseList 的 latest-wins 丟棄在途舊請求並重置 isLoading
      list: async (params) =>
        (params.keyword ?? '').trim() === ''
          ? {
              result: true,
              data: {
                items: [],
                total: 0,
                page: 1,
                per_page: BLOCKLIST_SEARCH_PAGE_SIZE,
                total_pages: 0,
              },
            }
          : foodItemAPI.list(params),
    },
    {
      page: 1,
      per_page: BLOCKLIST_SEARCH_PAGE_SIZE,
      keyword: '',
      scope: 'public',
    },
  )

  const hasKeyword = computed(
    () => (queryParams.keyword ?? '').trim() !== '',
  ) as unknown as Ref<boolean>

  const { schedule, flush } = useDebouncedCallback(() => {
    queryParams.page = 1
    void fetchData()
  })

  function onKeywordInput(value: string): void {
    queryParams.keyword = value
    if (value.trim() === '') flush()
    else schedule()
  }

  const clearKeyword = (): void => onKeywordInput('')

  const addedIds = ref<ReadonlySet<number>>(new Set())
  const addingId = ref<number | null>(null)
  const isAdded = (foodId: number): boolean => addedIds.value.has(foodId)

  async function addToBlocklist(food: FoodItem): Promise<boolean> {
    if (addingId.value !== null || isOffline.value || isAdded(food.id)) return false
    addingId.value = food.id
    try {
      const response = await recommendationBlocklistAPI.add(food.id)
      if (!response.result) {
        ElMessage.error(response.message || '加入黑名單失敗')
        return false
      }
      addedIds.value = new Set([...addedIds.value, food.id])
      ElMessage.success(`已將「${food.name}」加入黑名單，之後不會再推薦`)
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '加入黑名單失敗')
      return false
    } finally {
      addingId.value = null
    }
  }

  return {
    isLoading,
    loadError,
    fetchData,
    foodList,
    total,
    queryParams,
    hasKeyword,
    onKeywordInput,
    clearKeyword,
    changePage,
    addedIds,
    isAdded,
    addingId,
    isOffline,
    addToBlocklist,
  }
}
