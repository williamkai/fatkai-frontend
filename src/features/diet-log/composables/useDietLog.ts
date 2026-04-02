import { formatDateLocal } from '@/core/date'
import { dietLogAPI } from '../api'
import type { DailyDietDashboard, UpdateDietLogData } from '../types'

export function useDietLog() {
  const loading = ref(false)
  const dashboard = ref<DailyDietDashboard | null>(null)
  const selectedDate = ref<string>(formatDateLocal())

  const fetchDietData = async () => {
    if (!selectedDate.value) return
    loading.value = true
    try {
      const res = await dietLogAPI.getDashboard({ target_date: selectedDate.value })
      if (res.result) {
        dashboard.value = res.data
      }
    } catch (error) {
      console.error(error)
      ElMessage.error('載入資料失敗，請稍後再試')
      dashboard.value = null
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
    dashboard,
    selectedDate,
    fetchDietData,
    updateLog,
  }
}
