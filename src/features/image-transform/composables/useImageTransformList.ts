import type { ComputedRef, Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { imageTransformAPI } from '../api'
import { IMAGE_TRANSFORM_DELETE_CONFIRM, MAX_PENDING_IMAGE_TRANSFORMS } from '../constants'
import type { ImageTransformListParams, ImageTransformRead } from '../types'
import { useImageTransformPoller } from './useImageTransformPoller'

export interface UseImageTransformListReturn {
  list: Ref<ImageTransformRead[]>
  total: Ref<number>
  queryParams: ImageTransformListParams
  isLoading: Ref<boolean>
  fetchData: () => Promise<void>
  deletingId: Ref<number | null>
  handleDelete: (id: number) => Promise<boolean>
  /**
   * 已知同時處理中的數量已達上限。列表新到舊排序，pending 只會出現在最前面，
   * 所以只有在第 1 頁時才算得準；其他頁一律回 false，最終仍以後端 400 為準。
   */
  isPendingLimitReached: ComputedRef<boolean>
}

export function useImageTransformList(): UseImageTransformListReturn {
  const {
    list,
    total,
    queryParams,
    isLoading,
    fetchData,
    changePage,
    handleDelete: deleteJob,
  } = useBaseList<ImageTransformRead, ImageTransformListParams>(imageTransformAPI, {
    page: 1,
    per_page: 20,
  })

  const deletingId = ref<number | null>(null)
  const handleDelete = async (id: number): Promise<boolean> => {
    const job = list.value.find((item) => item.id === id)
    if (!job || job.status === 'pending' || deletingId.value !== null) return false
    const page = queryParams.page ?? 1
    const isLastOnPage = list.value.length === 1
    deletingId.value = id
    try {
      const deleted = await deleteJob(id, IMAGE_TRANSFORM_DELETE_CONFIRM)
      if (deleted && isLastOnPage && page > 1 && queryParams.page === page) changePage(page - 1)
      return deleted
    } finally {
      deletingId.value = null
    }
  }

  const pendingIds = (): number[] =>
    list.value.filter((item) => item.status === 'pending').map((item) => item.id)

  /** 只輪詢列表中 pending 的那幾筆（最多 3 筆），不整頁重抓 */
  const refreshPendingItems = async (): Promise<boolean> => {
    const ids = pendingIds()
    if (ids.length === 0) return false
    try {
      const results = await Promise.all(ids.map((id) => imageTransformAPI.getById(id)))
      const updated = new Map<number, ImageTransformRead>()
      for (const res of results) {
        if (res.result) updated.set(res.data.id, res.data)
      }
      // 以 id 對回目前的列表：輪詢期間若換頁，舊頁的結果自然對不上而被忽略
      list.value = list.value.map((item) => updated.get(item.id) ?? item)
    } catch (error) {
      showComposableApiErrorToast(error, '更新轉換狀態失敗', { silentCodes: ['RES_NOT_FOUND'] })
      return false
    }
    return pendingIds().length > 0
  }

  const { start, stop } = useImageTransformPoller(refreshPendingItems)

  // 列表內容一變（載入、換頁、輪詢更新）就同步輪詢狀態：有 pending 才輪詢
  watch(list, () => {
    if (pendingIds().length > 0) start()
    else stop()
  })

  const isPendingLimitReached = computed(
    () => queryParams.page === 1 && pendingIds().length >= MAX_PENDING_IMAGE_TRANSFORMS,
  )

  onMounted(() => {
    void fetchData()
  })

  return {
    list,
    total,
    queryParams,
    isLoading,
    fetchData,
    deletingId,
    handleDelete,
    isPendingLimitReached,
  }
}
