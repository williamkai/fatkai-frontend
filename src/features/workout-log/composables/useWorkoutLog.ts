import { formatDateLocal } from '@/core/date'
import { AppError } from '@/core/errors'
import { workoutLogAPI } from '../api'
import type {
  CreateWorkoutLogData,
  UpdateWorkoutLogData,
  WorkoutLogItem,
  WorkoutLogQueryParams,
} from '../types'
export type ViewMode = 'week' | 'month' | 'custom'

export function useWorkoutLog() {
  const loading = ref(false)
  const logs = ref<WorkoutLogItem[]>([])

  const viewMode = ref<ViewMode>('week')
  const anchorDate = ref(new Date())
  const keyword = ref('')

  const dateRange = ref({ start: '', end: '' })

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

  const fetchWorkoutLogs = async () => {
    loading.value = true
    try {
      const params: WorkoutLogQueryParams = {
        start_date: dateRange.value.start,
        end_date: dateRange.value.end,
        keyword: keyword.value,
      }

      if (viewMode.value === 'custom' && (!params.start_date || !params.end_date)) {
        loading.value = false
        return
      }

      const res = await workoutLogAPI.list(params)
      if (res.result) {
        logs.value = res.data.items
      }
    } catch (error) {
      logs.value = []
      if (error instanceof AppError && !error.handled) {
        if (error.code === 'RES_NOT_FOUND') return
        ElMessage.error('載入資料失敗，請稍後再試')
      }
    } finally {
      loading.value = false
    }
  }

  watch(
    [viewMode, anchorDate],
    ([newMode, newAnchor]) => {
      if (newMode !== 'custom') {
        dateRange.value = calculateRange(newMode, newAnchor)
        fetchWorkoutLogs()
      } else if (dateRange.value.start && dateRange.value.end) {
        // 自訂模式：沿用目前區間（由週/月帶入）拉資料；勿與 Toolbar 的 viewMode→search 重複觸發
        fetchWorkoutLogs()
      }
    },
    { immediate: true },
  )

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
      await fetchWorkoutLogs()
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('儲存失敗')
      }
      return false
    }
  }

  const updateLog = async (id: number, data: UpdateWorkoutLogData) => {
    try {
      await workoutLogAPI.update(id, data)
      ElMessage.success('更新成功！🎉')
      await fetchWorkoutLogs()
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新失敗')
      }
      return false
    }
  }

  const deleteLog = async (id: number) => {
    try {
      await ElMessageBox.confirm('確定要刪除嗎？', '刪除確認', { type: 'warning' })
      await workoutLogAPI.delete(id)
      ElMessage.success('已刪除')
      await fetchWorkoutLogs()
    } catch (error) {
      if (error === 'cancel') return
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('刪除失敗')
      }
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
