import { formatDateLocal } from '@/core/date'
import { bodyMetricAPI } from '../api'
import type {
  BodyMetricItem,
  BodyMetricQueryParams,
  CreateBodyMetricData,
  UpdateBodyMetricData,
  BodyMetricLatestParams,
} from '../types'

export function useBodyMetric() {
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
      console.error(error)
      ElMessage.error('載入身體數據失敗，請稍後再試')
      items.value = []
      total.value = 0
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
      console.error(error)
      ElMessage.error('載入最新身體數據失敗')
      latestItem.value = null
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
      console.error(error)
      ElMessage.error('新增失敗')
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
      console.error(error)
      ElMessage.error('更新失敗')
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
      if (error !== 'cancel') {
        console.error(error)
      }
    }
  }

  const setDateRange = (start: string, end: string) => {
    queryParams.start_date = start
    queryParams.end_date = end
  }

  onMounted(fetchBodyMetrics)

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
