import { formatDateLocal } from '@/core/date'
import { AppError } from '@/core/errors'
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
  const fetchListOnMount = options?.fetchListOnMount ?? true
  const loading = ref(false)
  const items = ref<BodyMetricItem[]>([])
  const total = ref(0)

  const queryParams = reactive<BodyMetricQueryParams & { per_page: number; page: number }>({
    start_date: formatDateLocal(),
    end_date: formatDateLocal(),
    page: 1,
    per_page: 12,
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
      // AppError 且 handled=false 表示全域靜默了，composable 自行決定
      if (error instanceof AppError && !error.handled) {
        // 404 = 尚無列表資料，靜默
        if (error.code === 'RES_NOT_FOUND') return
        ElMessage.error('載入失敗，請稍後再試')
      }
      // handled=true 代表全域已跳過提示，這裡什麼都不做
    } finally {
      loading.value = false
    }
  }

  const fetchLatestBodyMetric = async () => {
    loading.value = true
    try {
      const res = await bodyMetricAPI.get_latest(queryLatestParams)
      if (res.result) {
        latestItem.value = res.data || null
      }
    } catch (error) {
      latestItem.value = null
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') return
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('載入最新身體數據失敗')
      }
    } finally {
      loading.value = false
    }
  }

  const createMetric = async (data: CreateBodyMetricData) => {
    try {
      await bodyMetricAPI.create(data)
      ElMessage.success('已新增身體數據')
      await fetchBodyMetrics()
      return true
    } catch (error) {
      // 全域已處理（400/403/409/422/500）就不重複跳
      // create 不會有 RES_NOT_FOUND，所以 handled=false 的情況幾乎不會發生
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('新增失敗，請稍後再試')
      }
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
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新失敗，請稍後再試')
      }
      return false
    }
  }

  const deleteMetric = async (id: number) => {
    try {
      await ElMessageBox.confirm('確定要刪除這筆身體數據嗎？', '刪除確認', {
        type: 'warning',
        confirmButtonText: '刪除',
        cancelButtonText: '取消',
      })
      await bodyMetricAPI.delete(id)
      ElMessage.success('已刪除')
      await fetchBodyMetrics()
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('刪除失敗，請稍後再試')
      }
      // 其他（cancel）直接忽略
    }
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
