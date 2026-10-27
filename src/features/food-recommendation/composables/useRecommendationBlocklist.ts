import type { Ref } from 'vue'

import { useBaseList } from '@/composables/useBaseList'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { recommendationBlocklistAPI } from '../api'
import { BLOCKLIST_PAGE_SIZE } from '../constants'
import type { BlocklistItem, BlocklistQueryParams } from '../types'

export interface UseRecommendationBlocklistReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
  list: Ref<BlocklistItem[]>
  total: Ref<number>
  queryParams: BlocklistQueryParams
  changePage: (page: number) => void
  /** 目前勾選、準備批次移出的食物 ID */
  selectedIds: Ref<number[]>
  isSelected: (foodId: number) => boolean
  toggleSelected: (foodId: number) => void
  /** 本頁全部已勾選時取消，否則勾選本頁全部 */
  toggleSelectAll: () => void
  isAllSelected: () => boolean
  isRemoving: Ref<boolean>
  /** 確認後移出單一食物；成功回 true */
  removeOne: (item: BlocklistItem) => Promise<boolean>
  /** 確認後一次移出所有勾選的食物；成功回 true */
  removeSelected: () => Promise<boolean>
}

export function useRecommendationBlocklist(): UseRecommendationBlocklistReturn {
  const {
    list,
    total,
    queryParams,
    isLoading,
    loadError,
    fetchData,
    changePage: changeListPage,
  } = useBaseList<BlocklistItem, BlocklistQueryParams>(
    { list: recommendationBlocklistAPI.list },
    { page: 1, per_page: BLOCKLIST_PAGE_SIZE },
  )

  const selectedIds = ref<number[]>([])
  const isRemoving = ref(false)

  /** 勾選只在當頁有意義：換頁時清空，避免「全選」或批次移出誤動到看不見的項目 */
  function changePage(page: number): void {
    selectedIds.value = []
    changeListPage(page)
  }

  const isSelected = (foodId: number): boolean => selectedIds.value.includes(foodId)

  function toggleSelected(foodId: number): void {
    selectedIds.value = isSelected(foodId)
      ? selectedIds.value.filter((id) => id !== foodId)
      : [...selectedIds.value, foodId]
  }

  const isAllSelected = (): boolean =>
    list.value.length > 0 && list.value.every((item) => isSelected(item.food_id))

  function toggleSelectAll(): void {
    selectedIds.value = isAllSelected() ? [] : list.value.map((item) => item.food_id)
  }

  /** 移出後重新載入；若本頁被移空且不是第一頁，退回上一頁，避免停在空頁 */
  async function reloadAfterRemoval(): Promise<void> {
    selectedIds.value = []
    await fetchData()
    if (list.value.length === 0 && queryParams.page > 1) {
      queryParams.page -= 1
      await fetchData()
    }
  }

  async function removeWithConfirm(foodIds: number[], message: string): Promise<boolean> {
    isRemoving.value = true
    try {
      return await confirmAndDelete(
        async () => {
          const [foodId] = foodIds
          const response =
            foodIds.length === 1 && foodId !== undefined
              ? await recommendationBlocklistAPI.remove(foodId)
              : await recommendationBlocklistAPI.removeMany(foodIds)
          return response.result
        },
        {
          message,
          title: '移出黑名單',
          successMessage: '已移出黑名單，之後的推薦可能再次出現',
          errorFallback: '移出黑名單失敗',
          messageBoxOptions: { confirmButtonText: '移出' },
          afterSuccess: reloadAfterRemoval,
        },
      )
    } finally {
      isRemoving.value = false
    }
  }

  const removeOne = (item: BlocklistItem): Promise<boolean> =>
    removeWithConfirm([item.food_id], `確定要把「${item.name}」移出黑名單嗎？`)

  async function removeSelected(): Promise<boolean> {
    if (selectedIds.value.length === 0) return false
    return removeWithConfirm(
      [...selectedIds.value],
      `確定要把選取的 ${selectedIds.value.length} 樣食物移出黑名單嗎？`,
    )
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
    fetchData,
    list,
    total,
    queryParams,
    changePage,
    selectedIds,
    isSelected,
    toggleSelected,
    toggleSelectAll,
    isAllSelected,
    isRemoving,
    removeOne,
    removeSelected,
  }
}
