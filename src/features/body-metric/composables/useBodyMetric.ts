import type { Ref } from 'vue'

import { HISTORY_RANGE_MAX_ITEMS, HISTORY_RANGE_PAGE_SIZE } from '@/core/utils/paginatedFetch'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { formatDateLocal } from '@/core/utils/date'
import { fetchPaginatedRange } from '@/core/utils/paginatedFetch'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { bodyMetricAPI } from '../api'
import type {
  BodyMetricItem,
  BodyMetricLatestParams,
  CreateBodyMetricData,
  UpdateBodyMetricData,
} from '../types'

export interface UseBodyMetricOptions {
  /** 為 false 時不在 onMounted 自動拉列表（適合僅使用 get_latest 的區塊） */
  fetchListOnMount?: boolean
}

export interface UseBodyMetricMutationOptions {
  /**
   * 呼叫失敗且原因是連不上伺服器（core/http/errors.ts::isServerUnreachable()：完全沒收到回應，
   * 或收到 502/503/504 這類閘道回報服務不可用，常見於後端掛了但瀏覽器仍判斷有網路）時額外呼叫一次，
   * 供呼叫端（例如離線 pilot 的 useBodyMetricPage）降級把這筆操作存進本機草稿；不影響原本的錯誤 toast 行為。
   */
  onNetworkDown?: () => void | Promise<void>
}

export interface UseBodyMetricReturn {
  loading: Ref<boolean>
  isLatestLoading: Ref<boolean>
  items: Ref<BodyMetricItem[]>
  total: Ref<number>
  isRangeIncomplete: Ref<boolean>
  queryParams: { start_date: string; end_date: string }
  latestItem: Ref<BodyMetricItem | null>
  queryLatestParams: BodyMetricLatestParams
  fetchBodyMetrics: () => Promise<void>
  fetchLatestBodyMetric: () => Promise<void>
  createMetric: (
    data: CreateBodyMetricData,
    options?: UseBodyMetricMutationOptions,
  ) => Promise<BodyMetricItem | null>
  updateMetric: (
    id: number,
    data: UpdateBodyMetricData,
    options?: UseBodyMetricMutationOptions,
  ) => Promise<BodyMetricItem | null>
  deleteMetric: (id: number, options?: UseBodyMetricMutationOptions) => Promise<boolean>
  setDateRange: (start: string, end: string) => void
}

const RANGE_INCOMPLETE_MESSAGE = `此區間超過可載入上限（${HISTORY_RANGE_MAX_ITEMS}），僅顯示部分紀錄，請縮小日期範圍`

export function useBodyMetric(options?: UseBodyMetricOptions): UseBodyMetricReturn {
  const fetchListOnMount = options?.fetchListOnMount === true
  const serverAvailabilityStore = useServerAvailabilityStore()
  const loading = ref(false)
  const isLatestLoading = ref(false)
  const items = ref<BodyMetricItem[]>([])
  const total = ref(0)
  const isRangeIncomplete = ref(false)

  const queryParams = reactive<{ start_date: string; end_date: string }>({
    start_date: formatDateLocal(),
    end_date: formatDateLocal(),
  })
  const latestItem = ref<BodyMetricItem | null>(null)
  const queryLatestParams = reactive<BodyMetricLatestParams>({
    as_of_date: formatDateLocal(),
  })

  const listGuard = useAsyncGuard()
  const latestGuard = useAsyncGuard()

  const fetchBodyMetrics = async () => {
    loading.value = true
    let current = true
    try {
      const guarded = await listGuard.run((isStale) =>
        fetchPaginatedRange<BodyMetricItem>({
          maxItems: HISTORY_RANGE_MAX_ITEMS,
          perPage: HISTORY_RANGE_PAGE_SIZE,
          isStale,
          fetchPage: async (page, perPage) => {
            const res = await bodyMetricAPI.list({
              start_date: queryParams.start_date,
              end_date: queryParams.end_date,
              page,
              per_page: perPage,
            })
            if (!res.result || !res.data) {
              throw new Error(res.message || '載入失敗')
            }
            return res.data
          },
        }),
      )
      current = guarded.ok
      if (!guarded.ok || guarded.value === null) return

      const result = guarded.value
      items.value = result.items
      total.value = result.total
      isRangeIncomplete.value = result.incomplete
      if (result.incomplete) {
        ElMessage.warning(RANGE_INCOMPLETE_MESSAGE)
      }
    } catch (error) {
      items.value = []
      total.value = 0
      isRangeIncomplete.value = false
      showComposableApiErrorToast(error, '載入失敗，請稍後再試', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (current) loading.value = false
    }
  }

  const fetchLatestBodyMetric = async () => {
    isLatestLoading.value = true
    let current = true
    try {
      const result = await latestGuard.run(() => bodyMetricAPI.get_latest(queryLatestParams))
      current = result.ok
      if (!result.ok) return
      if (result.value.result) {
        latestItem.value = result.value.data || null
      }
    } catch (error) {
      latestItem.value = null
      showComposableApiErrorToast(error, '載入最新身體數據失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (current) isLatestLoading.value = false
    }
  }

  const createMetric = async (
    data: CreateBodyMetricData,
    options?: UseBodyMetricMutationOptions,
  ): Promise<BodyMetricItem | null> => {
    try {
      const response = await bodyMetricAPI.create(data)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '新增失敗，請稍後再試')
        return null
      }
      ElMessage.success('已新增身體數據')
      return response.data
    } catch (error) {
      if (isServerUnreachable(error)) {
        serverAvailabilityStore.markServerUnavailable()
        await options?.onNetworkDown?.()
        return null
      }
      showComposableApiErrorToast(error, '新增失敗，請稍後再試')
      return null
    }
  }
  const updateMetric = async (
    id: number,
    data: UpdateBodyMetricData,
    options?: UseBodyMetricMutationOptions,
  ): Promise<BodyMetricItem | null> => {
    try {
      const response = await bodyMetricAPI.update(id, data)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '更新失敗，請稍後再試')
        return null
      }
      ElMessage.success('已更新身體數據')
      return response.data
    } catch (error) {
      if (isServerUnreachable(error)) {
        serverAvailabilityStore.markServerUnavailable()
        await options?.onNetworkDown?.()
        return null
      }
      showComposableApiErrorToast(error, '更新失敗，請稍後再試')
      return null
    }
  }

  const deleteMetric = async (id: number, options?: UseBodyMetricMutationOptions) => {
    return confirmAndDelete(
      async () => {
        const response = await bodyMetricAPI.delete(id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗，請稍後再試')
          return false
        }
        return true
      },
      {
        message: '確定要刪除這筆身體數據嗎？',
        successMessage: '已刪除',
        errorFallback: '刪除失敗，請稍後再試',
        onError: async (err) => {
          if (isServerUnreachable(err)) {
            serverAvailabilityStore.markServerUnavailable()
            await options?.onNetworkDown?.()
            return
          }
          showComposableApiErrorToast(err, '刪除失敗，請稍後再試')
        },
      },
    )
  }

  const setDateRange = (start: string, end: string) => {
    queryParams.start_date = start
    queryParams.end_date = end
  }

  if (fetchListOnMount) {
    onMounted(() => {
      void fetchBodyMetrics()
    })
  }

  return {
    loading,
    isLatestLoading,
    items,
    total,
    isRangeIncomplete,
    queryParams,
    latestItem,
    queryLatestParams,
    fetchBodyMetrics,
    fetchLatestBodyMetric,
    createMetric,
    updateMetric,
    deleteMetric,
    setDateRange,
  }
}
