import { ref, computed, watch } from 'vue'
import { workoutLogAPI } from '@/api/workout-log'
import type { WorkoutLogItem, WorkoutLogQueryParams, CreateWorkoutLogData } from '@/api/workout-log'
import { ElMessage, ElMessageBox } from 'element-plus'

// 定義檢視模式
export type ViewMode = 'week' | 'month' | 'search'

// ★★★ 新增：將日期格式化工具 export 出來，讓 Component 共用 ★★★
export const formatDateLocal = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function useWorkoutLog() {
  const loading = ref(false)
  const logs = ref<WorkoutLogItem[]>([])

  // 1. 狀態管理
  const viewMode = ref<ViewMode>('week')
  const anchorDate = ref(new Date()) // 預設為當下本地時間
  const keyword = ref('')

  // 2. 計算查詢區間 (Start/End Date)
  const dateRange = computed(() => {
    const d = new Date(anchorDate.value)
    const year = d.getFullYear()
    const month = d.getMonth()
    const date = d.getDate()
    const day = d.getDay() // 0 (週日) - 6 (週六)

    if (viewMode.value === 'week') {
      // 計算本週一 ~ 本週日 (固定週一為每週第一天)
      // 如果今天是週日(0)，週一就是 6 天前；否則就是 (day - 1) 天前
      const diffToMon = day === 0 ? -6 : 1 - day

      const monday = new Date(year, month, date + diffToMon)
      const sunday = new Date(year, month, date + diffToMon + 6)

      return { start: formatDateLocal(monday), end: formatDateLocal(sunday) }
    } else if (viewMode.value === 'month') {
      const firstDay = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      return { start: formatDateLocal(firstDay), end: formatDateLocal(lastDay) }
    }

    return { start: '', end: '' }
  })

  // 3. 核心動作：抓取資料
  const fetchWorkoutLogs = async () => {
    loading.value = true
    try {
      const params = (
        viewMode.value === 'search'
          ? { keyword: keyword.value }
          : { start_date: dateRange.value.start, end_date: dateRange.value.end }
      ) as WorkoutLogQueryParams

      const res = await workoutLogAPI.list(params)

      if (res.result) {
        logs.value = res.data.items
      }
    } catch (error) {
      console.error(error)
      logs.value = []
    } finally {
      loading.value = false
    }
  }

  // 4. 切換日期
  const navigateDate = (direction: -1 | 1) => {
    const d = new Date(anchorDate.value)
    if (viewMode.value === 'week') {
      d.setDate(d.getDate() + direction * 7)
    } else if (viewMode.value === 'month') {
      d.setMonth(d.getMonth() + direction)
    }
    anchorDate.value = d
  }

  // 5. 建立/刪除
  const createLog = async (data: CreateWorkoutLogData) => {
    try {
      await workoutLogAPI.create(data)
      ElMessage.success('訓練紀錄已儲存！💪')
      fetchWorkoutLogs()
      return true
    } catch (error) {
      console.error(error)
      ElMessage.error('儲存失敗')
      return false
    }
  }

  const deleteLog = async (id: number) => {
    try {
      await ElMessageBox.confirm('確定要刪除嗎？', '刪除確認', { type: 'warning' })
      await workoutLogAPI.delete(id)
      ElMessage.success('已刪除')
      fetchWorkoutLogs()
    } catch {
      /* ignore */
    }
  }

  // 監聽變化
  watch(
    [anchorDate, viewMode],
    () => {
      if (viewMode.value !== 'search') fetchWorkoutLogs()
    },
    { immediate: true },
  )

  return {
    loading,
    logs,
    viewMode,
    anchorDate,
    keyword,
    dateRange,
    fetchWorkoutLogs,
    navigateDate,
    createLog,
    deleteLog,
  }
}
