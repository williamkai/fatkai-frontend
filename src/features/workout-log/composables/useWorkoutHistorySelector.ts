import type { Ref } from 'vue'

import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { workoutLogAPI } from '../api'
import { listMirrorRecords } from '../offline/mirrorRepository'
import type { WorkoutLogItem, WorkoutLogQueryParams } from '../types'
import { recordToItem } from './useWorkoutLog'

export interface UseWorkoutHistorySelectorReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  historyLogs: Ref<WorkoutLogItem[]>
  totalItems: Ref<number>
  queryParams: WorkoutLogQueryParams
  fetchHistory: () => Promise<void>
  changePage: (page: number) => void
}

/**
 * 「匯入歷史紀錄」清單：未同步模組或本機優先讀取偏好開啟時，直接查本地鏡像，不打 API
 * （比照 useExerciseSelector.ts／useWorkoutLog.ts 的本地優先架構）；已同步時沿用線上分頁。
 */
export function useWorkoutHistorySelector(
  isVisible: Ref<boolean>,
): UseWorkoutHistorySelectorReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.WORKOUT_LOG,
  )

  const {
    isLoading: onlineIsLoading,
    loadError: onlineLoadError,
    list: onlineHistoryLogs,
    total: onlineTotalItems,
    queryParams: onlineQueryParams,
    fetchData: onlineFetchHistory,
    changePage: onlineChangePage,
  } = useBaseList<WorkoutLogItem, WorkoutLogQueryParams>(workoutLogAPI, {
    page: 1,
    per_page: 10,
    keyword: '',
  })

  const localAll = ref<WorkoutLogItem[]>([])
  const localLoading = ref(false)
  const localQueryParams = reactive<WorkoutLogQueryParams>({ page: 1, per_page: 10, keyword: '' })

  // latest-wins：重疊 refresh 只讓最新一次寫入結果／loading（L-089）
  let localRefreshGeneration = 0
  const refreshLocal = async (): Promise<void> => {
    const generation = ++localRefreshGeneration
    localLoading.value = true
    try {
      const records = await listMirrorRecords()
      if (generation !== localRefreshGeneration) return
      localAll.value = records
        .filter((record) => record.syncStatus !== 'pending_delete') // 使用者已刪除，不提供匯入
        .map(recordToItem)
        .sort((a, b) => b.start_time.localeCompare(a.start_time))
    } finally {
      if (generation === localRefreshGeneration) localLoading.value = false
    }
  }

  const localFiltered = computed<WorkoutLogItem[]>(() => {
    const kw = localQueryParams.keyword?.trim().toLowerCase()
    if (!kw) return localAll.value
    return localAll.value.filter((item) =>
      `${item.title ?? ''} ${item.note ?? ''}`.toLowerCase().includes(kw),
    )
  })
  const localTotalItems = computed(() => localFiltered.value.length)
  const localHistoryLogs = computed<WorkoutLogItem[]>(() => {
    const perPage = localQueryParams.per_page ?? 10
    const page = localQueryParams.page ?? 1
    const start = (page - 1) * perPage
    return localFiltered.value.slice(start, start + perPage)
  })

  // 本地鏡像讀取不打 API，無載入失敗狀態
  const loadError = computed(() => (shouldUseLocalMirror.value ? false : onlineLoadError.value))
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
  )
  const historyLogs = computed(() =>
    shouldUseLocalMirror.value ? localHistoryLogs.value : onlineHistoryLogs.value,
  )
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )

  const fetchHistory = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await refreshLocal()
      return
    }
    await onlineFetchHistory()
  }

  const changePage = (page: number): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = page
      return
    }
    onlineChangePage(page)
  }

  let ignoreNextKeywordChange = false

  const { schedule, cancel } = useDebouncedCallback(() => {
    queryParams.page = 1
    void fetchHistory()
  })

  watch(isVisible, (visible) => {
    cancel()
    if (!visible) return
    if (queryParams.keyword !== '') {
      ignoreNextKeywordChange = true
    }
    queryParams.keyword = ''
    queryParams.page = 1
    void fetchHistory()
  })

  watch(
    () => queryParams.keyword,
    () => {
      if (ignoreNextKeywordChange) {
        ignoreNextKeywordChange = false
        return
      }
      if (!isVisible.value) return
      if (shouldUseLocalMirror.value) {
        queryParams.page = 1
        void fetchHistory()
        return
      }
      schedule()
    },
  )

  return {
    isLoading,
    loadError,
    historyLogs,
    totalItems,
    queryParams,
    fetchHistory,
    changePage,
  }
}
