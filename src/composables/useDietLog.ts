// src/composables/useDietLog.ts
import { ref, watch } from 'vue'
import { dietLogAPI } from '@/api/diet-log'
import type {
  DietLogItem,
  DailySummary,
  DietLogQueryParams,
  UpdateDietLogData,
} from '@/api/diet-log'
import { formatDateLocal } from '@/utils/date' // 引入工具

export function useDietLog() {
  const loading = ref(false)
  const logs = ref<DietLogItem[]>([])
  const summary = ref<DailySummary | null>(null)
  const selectedDate = ref<string>(formatDateLocal())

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

      // ★★★ 修正重點：加上 .data ★★★
      // logRes 是 ApiResponse<DietLogItem[]>
      if (logRes.result) {
        logs.value = logRes.data.items
      }

      // summaryRes 是 ApiResponse<DailySummary>
      if (summaryRes.result) {
        summary.value = summaryRes.data
      }
    } catch (error) {
      console.error('Fetch diet data failed:', error)
      logs.value = []
      summary.value = null
    } finally {
      loading.value = false
    }
  }

  // ★ 新增：更新紀錄 (份數/時間)
  const updateLog = async (id: number, data: UpdateDietLogData) => {
    try {
      await dietLogAPI.update(id, data)
      ElMessage.success('更新成功')
      await fetchDietData() // 更新後重新抓取數據
    } catch (error) {
      console.error('Update failed', error)
      ElMessage.error('更新失敗')
    }
  }

  // 監聽日期變化，自動重抓資料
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
