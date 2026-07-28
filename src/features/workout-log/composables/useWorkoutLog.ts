import type { Ref } from 'vue'

import { HISTORY_RANGE_MAX_ITEMS, HISTORY_RANGE_PAGE_SIZE } from '@/core/constants'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { formatDateLocal } from '@/core/utils/date'
import { fetchPaginatedRange } from '@/core/utils/paginatedFetch'
import { workoutLogAPI } from '../api'
import type {
  CreateWorkoutLogData,
  UpdateWorkoutLogData,
  WorkoutLogItem,
  WorkoutLogQueryParams,
  ViewMode,
} from '../types'

const RANGE_INCOMPLETE_MESSAGE = `此區間超過可載入上限（${HISTORY_RANGE_MAX_ITEMS}），僅顯示部分紀錄，請縮小日期範圍`

export interface UseWorkoutLogReturn {
  loading: Ref<boolean>
  logs: Ref<WorkoutLogItem[]>
  total: Ref<number>
  isRangeIncomplete: Ref<boolean>
  viewMode: Ref<ViewMode>
  anchorDate: Ref<Date>
  keyword: Ref<string>
  dateRange: Ref<{ start: string; end: string }>
  fetchWorkoutLogs: () => Promise<void>
  navigateDate: (direction: -1 | 1) => void
  createLog: (data: CreateWorkoutLogData) => Promise<boolean>
  updateLog: (id: number, data: UpdateWorkoutLogData) => Promise<boolean>
  deleteLog: (id: number) => Promise<boolean>
  isSessionManagerOpen: Ref<boolean>
  isSubmitting: Ref<boolean>
  editingLog: Ref<WorkoutLogItem | null>
  targetDate: Ref<string>
  defaultTitle: Ref<string>
  startWorkout: () => void
  handleQuickCreate: (dateStr: string, title?: string) => void
  openEditSession: (log: WorkoutLogItem) => void
  handleSessionSubmit: (data: CreateWorkoutLogData) => Promise<void>
  handleDateRangeUpdate: (newRange: { start: string; end: string }) => void
}

export function useWorkoutLog(): UseWorkoutLogReturn {
  const loading = ref(false)
  const logs = ref<WorkoutLogItem[]>([])
  const total = ref(0)
  const isRangeIncomplete = ref(false)

  const viewMode = ref<ViewMode>('week')
  const anchorDate = ref(new Date())
  const keyword = ref('')

  const dateRange = ref({ start: '', end: '' })

  // 版本計數：確保只有最新一次請求的結果會寫入狀態
  let fetchVersion = 0

  const calculateRange = (mode: ViewMode, dateObj: Date): { start: string; end: string } => {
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

  const fetchWorkoutLogs = async (): Promise<void> => {
    const currentVersion = ++fetchVersion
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

      const result = await fetchPaginatedRange<WorkoutLogItem>({
        maxItems: HISTORY_RANGE_MAX_ITEMS,
        perPage: HISTORY_RANGE_PAGE_SIZE,
        isStale: () => currentVersion !== fetchVersion,
        fetchPage: async (page, perPage) => {
          const res = await workoutLogAPI.list({ ...params, page, per_page: perPage })
          if (!res.result || !res.data) {
            throw new Error(res.message || '載入資料失敗')
          }
          return res.data
        },
      })

      if (result === null || currentVersion !== fetchVersion) return

      logs.value = result.items
      total.value = result.total
      isRangeIncomplete.value = result.incomplete
      if (result.incomplete) {
        ElMessage.warning(RANGE_INCOMPLETE_MESSAGE)
      }
    } catch (error) {
      if (currentVersion !== fetchVersion) return
      logs.value = []
      total.value = 0
      isRangeIncomplete.value = false
      showComposableApiErrorToast(error, '載入資料失敗，請稍後再試', {
        silentCodes: ['RES_NOT_FOUND'],
      })
    } finally {
      if (currentVersion === fetchVersion) {
        loading.value = false
      }
    }
  }

  watch(
    [viewMode, anchorDate],
    ([newMode, newAnchor]) => {
      if (newMode !== 'custom') {
        dateRange.value = calculateRange(newMode, newAnchor)
        void fetchWorkoutLogs()
      } else if (dateRange.value.start && dateRange.value.end) {
        // 自訂模式：沿用目前區間（由週/月帶入）拉資料；勿與 Toolbar 的 viewMode→search 重複觸發
        void fetchWorkoutLogs()
      }
    },
    { immediate: true },
  )

  const navigateDate = (direction: -1 | 1): void => {
    if (viewMode.value === 'custom') return

    const d = new Date(anchorDate.value)
    if (viewMode.value === 'week') {
      d.setDate(d.getDate() + direction * 7)
    } else if (viewMode.value === 'month') {
      d.setMonth(d.getMonth() + direction)
    }
    anchorDate.value = d
  }

  const createLog = async (data: CreateWorkoutLogData): Promise<boolean> => {
    try {
      const response = await workoutLogAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '儲存失敗')
        return false
      }
      ElMessage.success('訓練紀錄已儲存！💪')
      await fetchWorkoutLogs()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '儲存失敗')
      return false
    }
  }

  const updateLog = async (id: number, data: UpdateWorkoutLogData): Promise<boolean> => {
    try {
      const response = await workoutLogAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return false
      }
      ElMessage.success('更新成功！🎉')
      await fetchWorkoutLogs()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    }
  }

  const deleteLog = async (id: number): Promise<boolean> => {
    return confirmAndDelete(
      async () => {
        const response = await workoutLogAPI.delete(id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: '確定要刪除嗎？',
        successMessage: '已刪除',
        afterSuccess: () => fetchWorkoutLogs(),
      },
    )
  }

  const isSessionManagerOpen = ref(false)
  const isSubmitting = ref(false)
  const editingLog = ref<WorkoutLogItem | null>(null)
  const targetDate = ref('')
  const defaultTitle = ref('日常訓練')

  const startWorkout = (): void => {
    editingLog.value = null
    targetDate.value = formatDateLocal()
    defaultTitle.value = '日常訓練'
    isSessionManagerOpen.value = true
  }

  const handleQuickCreate = (dateStr: string, title: string = '日常訓練'): void => {
    editingLog.value = null
    targetDate.value = dateStr
    defaultTitle.value = title
    isSessionManagerOpen.value = true
  }

  const openEditSession = (log: WorkoutLogItem): void => {
    editingLog.value = log
    isSessionManagerOpen.value = true
  }

  const handleSessionSubmit = async (data: CreateWorkoutLogData): Promise<void> => {
    if (isSubmitting.value) return

    isSubmitting.value = true
    try {
      let isSuccess = false
      if (editingLog.value) {
        isSuccess = await updateLog(editingLog.value.id, data)
      } else {
        isSuccess = await createLog(data)
      }

      if (!isSuccess) return

      isSessionManagerOpen.value = false
      editingLog.value = null
    } finally {
      isSubmitting.value = false
    }
  }

  const handleDateRangeUpdate = (newRange: { start: string; end: string }): void => {
    dateRange.value = newRange
    if (newRange.start && newRange.end) {
      void fetchWorkoutLogs()
    }
  }

  return {
    loading,
    logs,
    total,
    isRangeIncomplete,
    viewMode,
    anchorDate,
    keyword,
    dateRange,
    fetchWorkoutLogs,
    navigateDate,
    createLog,
    updateLog,
    deleteLog,
    isSessionManagerOpen,
    isSubmitting,
    editingLog,
    targetDate,
    defaultTitle,
    startWorkout,
    handleQuickCreate,
    openEditSession,
    handleSessionSubmit,
    handleDateRangeUpdate,
  }
}
