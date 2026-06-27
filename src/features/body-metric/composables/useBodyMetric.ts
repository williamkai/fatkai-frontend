import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { formatDateLocal } from '@/core/utils/date'
import { bodyMetricAPI } from '../api'
import type {
  BodyMetricItem,
  BodyMetricLatestParams,
  BodyMetricQueryParams,
  CreateBodyMetricData,
  UpdateBodyMetricData,
} from '../types'

export interface UseBodyMetricOptions {
  /** 為 false 時不在 onMounted 自動拉列表（適合僅使用 get_latest 的區塊） */
  fetchListOnMount?: boolean
}

export function useBodyMetric(options?: UseBodyMetricOptions) {
  const fetchListOnMount = options?.fetchListOnMount === true
  const loading = ref(false)
  const isLatestLoading = ref(false)
  const items = ref<BodyMetricItem[]>([])
  const total = ref(0)

  const queryParams = reactive<BodyMetricQueryParams & { per_page: number; page: number }>({
    start_date: formatDateLocal(),
    end_date: formatDateLocal(),
    page: 1,
    per_page: 100,
  })
  const latestItem = ref<BodyMetricItem | null>(null)
  const queryLatestParams = reactive<BodyMetricLatestParams>({
    as_of_date: formatDateLocal(),
  })

  const fetchBodyMetrics = async () => {
    loading.value = true
    try {
      const res = await bodyMetricAPI.list(queryParams)
      if (res.result) {
        items.value = res.data.items
        total.value = res.data.total ?? res.data.items.length
      }
    } catch (error) {
      items.value = []
      total.value = 0
      showComposableApiErrorToast(error, '載入失敗，請稍後再試', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      loading.value = false
    }
  }

  const fetchLatestBodyMetric = async () => {
    isLatestLoading.value = true
    try {
      const res = await bodyMetricAPI.get_latest(queryLatestParams)
      if (res.result) {
        latestItem.value = res.data || null
      }
    } catch (error) {
      latestItem.value = null
      showComposableApiErrorToast(error, '載入最新身體數據失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLatestLoading.value = false
    }
  }

  const createMetric = async (data: CreateBodyMetricData) => {
    try {
      await bodyMetricAPI.create(data)
      ElMessage.success('已新增身體數據')
      await fetchBodyMetrics()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '新增失敗，請稍後再試')
      return false
    }
  }
  const updateMetric = async (id: number, data: UpdateBodyMetricData) => {
    try {
      await bodyMetricAPI.update(id, data)
      ElMessage.success('已更新身體數據')
      await fetchBodyMetrics()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗，請稍後再試')
      return false
    }
  }

  const deleteMetric = async (id: number) => {
    return confirmAndDelete(
      async () => {
        await bodyMetricAPI.delete(id)
      },
      {
        message: '確定要刪除這筆身體數據嗎？',
        successMessage: '已刪除',
        errorFallback: '刪除失敗，請稍後再試',
        afterSuccess: () => fetchBodyMetrics(),
      },
    )
  }

  const setDateRange = (start: string, end: string) => {
    queryParams.start_date = start
    queryParams.end_date = end
    queryParams.page = 1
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
