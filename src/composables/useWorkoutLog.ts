import { ref, watch } from 'vue'
import { workoutLogAPI } from '@/api/workout-log'
import type {
  WorkoutLogItem,
  WorkoutLogQueryParams,
  CreateWorkoutLogData,
  UpdateWorkoutLogData,
} from '@/api/workout-log'
import { ElMessage, ElMessageBox } from 'element-plus'

// export ViewMode 讓外部可以使用
export type ViewMode = 'week' | 'month' | 'custom'

// 工具函式
export const formatDateLocal = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function useWorkoutLog() {
  const loading = ref(false)
  const logs = ref<WorkoutLogItem[]>([])

  // 狀態管理
  const viewMode = ref<ViewMode>('week')
  const anchorDate = ref(new Date())
  const keyword = ref('')

  // dateRange 為 ref，允許自訂修改
  const dateRange = ref({ start: '', end: '' })

  // 計算週/月的範圍
  const calculateRange = (mode: ViewMode, dateObj: Date) => {
    const d = new Date(dateObj)
    const year = d.getFullYear()
    const month = d.getMonth()
    const date = d.getDate()
    const day = d.getDay()

    if (mode === 'week') {
      const diffToMon = day === 0 ? -6 : 1 - day
      const monday = new Date(year, month, date + diffToMon)
      const sunday = new Date(year, month, date + diffToMon + 6)
      return { start: formatDateLocal(monday), end: formatDateLocal(sunday) }
    } else if (mode === 'month') {
      const firstDay = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      return { start: formatDateLocal(firstDay), end: formatDateLocal(lastDay) }
    }
    return { start: dateRange.value.start, end: dateRange.value.end }
  }

  // ★★★ 修正重點 1：先定義 fetchWorkoutLogs ★★★
  const fetchWorkoutLogs = async () => {
    loading.value = true
    try {
      const params: WorkoutLogQueryParams = {
        start_date: dateRange.value.start,
        end_date: dateRange.value.end,
        keyword: keyword.value,
      }

      // 如果是 custom 模式但沒選日期，就不要送出請求
      if (viewMode.value === 'custom' && (!params.start_date || !params.end_date)) {
        loading.value = false
        return
      }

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

  // ★★★ 修正重點 2：再定義 Watch，這樣它執行時 fetchWorkoutLogs 已經存在了 ★★★
  watch(
    [viewMode, anchorDate],
    ([newMode, newAnchor]) => {
      if (newMode !== 'custom') {
        dateRange.value = calculateRange(newMode, newAnchor)
        fetchWorkoutLogs()
      }
    },
    { immediate: true },
  )

  // 其他函式保持不變...
  const navigateDate = (direction: -1 | 1) => {
    if (viewMode.value === 'custom') return

    const d = new Date(anchorDate.value)
    if (viewMode.value === 'week') {
      d.setDate(d.getDate() + direction * 7)
    } else if (viewMode.value === 'month') {
      d.setMonth(d.getMonth() + direction)
    }
    anchorDate.value = d
  }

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

  const updateLog = async (id: number, data: UpdateWorkoutLogData) => {
    try {
      await workoutLogAPI.update(id, data)
      ElMessage.success('更新成功！🎉')
      fetchWorkoutLogs() // 更新列表
      return true
    } catch (error) {
      console.error(error)
      ElMessage.error('更新失敗')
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
    updateLog,
    deleteLog,
  }
}
