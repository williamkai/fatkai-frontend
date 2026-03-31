import { formatDateLocal } from '@/core/date'
import { dietLogAPI } from '../api'
import type { DailySummary, DietLogItem, DietLogQueryParams, UpdateDietLogData } from '../types'

export function useDietLog() {
  const loading = ref(false)
  const logs = ref<DietLogItem[]>([])
  const summary = ref<DailySummary | null>(null)
  const selectedDate = ref<string>(formatDateLocal())
  const defaultSummary = (date: string): DailySummary => ({
    target_date: date,
    total_calories: 0,
    total_protein: 0,
    total_fat: 0,
    total_carbohydrates: 0,
    total_sodium: 0,
    record_count: 0,
  })

  const fetchDietData = async () => {
    if (!selectedDate.value) return

    loading.value = true
    try {
      const params: DietLogQueryParams = {
        start_date: selectedDate.value,
        end_date: selectedDate.value,
      }

      const [logRes, summaryRes] = await Promise.all([
        dietLogAPI.list(params),
        dietLogAPI.getSummary(params),
      ])

      if (logRes.result) {
        logs.value = logRes.data.items
      }

      if (summaryRes.result) {
        summary.value = summaryRes.data.items[0] || defaultSummary(selectedDate.value)
      }
    } catch (error) {
      console.error(error)
      ElMessage.error('載入資料失敗，請稍後再試')
      logs.value = []
      summary.value = null
    } finally {
      loading.value = false
    }
  }

  const updateLog = async (id: number, data: UpdateDietLogData) => {
    try {
      await dietLogAPI.update(id, data)
      ElMessage.success('更新成功')
      await fetchDietData()
    } catch (error) {
      console.error('Update failed', error)
      ElMessage.error('更新失敗')
    }
  }

  watch(selectedDate, () => fetchDietData(), { immediate: true })

  return {
    loading,
    logs,
    summary,
    selectedDate,
    fetchDietData,
    updateLog,
  }
}
