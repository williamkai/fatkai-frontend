import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { useExerciseCatalogSync } from '@/features/exercise-library/composables/useExerciseCatalogSync'
import { mirrorToExerciseItem } from '@/features/exercise-library/offline/mirrorToItem'
import type {
  CreateExerciseData,
  ExerciseItem,
  ExerciseQueryParams,
  ExerciseScope,
} from '@/features/exercise-library/types'
import { useAuthStore } from '@/stores/auth'

export interface UseExerciseSelectorReturn {
  exerciseList: ComputedRef<ExerciseItem[]>
  queryParams: ExerciseQueryParams
  isLoading: ComputedRef<boolean>
  totalItems: ComputedRef<number>
  isFormSubmitting: ComputedRef<boolean>
  showFormDialog: Ref<boolean>
  openCreate: () => void
  changePage: (page: number) => void
  submitForm: (data: CreateExerciseData) => Promise<void>
  onKeywordInput: (val: string) => void
  handleChipClick: (part: string) => void
  handleToggleScope: () => void
  triggerSearch: (immediate?: boolean) => void
}

/**
 * 動作選擇 Drawer 的清單/搜尋/新增邏輯，比照 useDietLogManagerFlow.ts 的本地優先（local-first）架構：
 * 未同步模組強制走本地目錄快取，已同步模組沿用線上 useExerciseList 分頁。
 * visible 開關的重設/載入交由本 composable 內部 watch 擁有，比照同 feature 的
 * useWorkoutHistorySelector.ts／WorkoutHistorySelector.vue 慣例，元件不需自行處理開啟時序。
 */
export function useExerciseSelector(visible: Ref<boolean>): UseExerciseSelectorReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.EXERCISE_LIB,
  )
  const authStore = useAuthStore()
  const exerciseSync = useExerciseCatalogSync()

  const {
    exerciseList: onlineExerciseList,
    queryParams: onlineQueryParams,
    fetchExercises: onlineFetchExercises,
    isLoading: onlineIsLoading,
    totalItems: onlineTotalItems,
    changePage: onlineChangePage,
    handleSearch: onlineHandleSearch,
    showFormDialog,
    isFormSubmitting: onlineIsFormSubmitting,
    openCreate,
    submitForm: onlineSubmitForm,
  } = useExerciseList()

  // 本機優先分流：離線挑選動作直接查本地目錄快取，不打 API。
  // 部位快篩／關鍵字搜尋共用 keyword 欄位是既有 API contract 限制，本機這邊沿用同一套語意。
  const localAll = ref<ExerciseItem[]>([])
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive<ExerciseQueryParams>({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
  })

  const refreshLocal = async (): Promise<void> => {
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await exerciseSync.searchOffline(localQueryParams.keyword)
        : await exerciseSync.listOffline()
      localAll.value = records.map(mirrorToExerciseItem)
    } finally {
      localLoading.value = false
    }
  }

  /** creator_id 為 null：本機手打尚未推送的自訂動作，一律視為「我的」 */
  const isMineLocally = (ex: ExerciseItem): boolean =>
    ex.creator_id === (authStore.user?.id ?? null) || ex.creator_id === null

  const scopedLocalList = computed<ExerciseItem[]>(() => {
    if (localQueryParams.scope === 'mine') return localAll.value.filter(isMineLocally)
    if (localQueryParams.scope === 'all') return localAll.value.filter((ex) => ex.is_public)
    const mine = localAll.value.filter(isMineLocally)
    const publicOnes = localAll.value.filter((ex) => ex.is_public && !isMineLocally(ex))
    return [...mine, ...publicOnes]
  })

  const localTotalItems = computed(() => scopedLocalList.value.length)
  const localExerciseList = computed<ExerciseItem[]>(() => {
    const perPage = localQueryParams.per_page ?? 12
    const page = localQueryParams.page ?? 1
    const start = (page - 1) * perPage
    return scopedLocalList.value.slice(start, start + perPage)
  })

  const localFetchExercises = async (): Promise<void> => {
    await refreshLocal()
  }
  const localHandleSearch = (): void => {
    localQueryParams.page = 1
    void refreshLocal()
  }
  const localChangePage = (page: number): void => {
    localQueryParams.page = page
  }
  const localSubmitForm = async (data: CreateExerciseData): Promise<void> => {
    localFormSubmitting.value = true
    try {
      await exerciseSync.createOffline({
        name: data.name,
        part: data.part ?? null,
        exerciseType: data.exercise_type ?? null,
        description: data.description ?? null,
      })
      showFormDialog.value = false
      await refreshLocal()
      ElMessage.success('動作已新增（本機儲存，未同步）')
    } finally {
      localFormSubmitting.value = false
    }
  }

  const exerciseList = computed(() =>
    shouldUseLocalMirror.value ? localExerciseList.value : onlineExerciseList.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
  )
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
  )
  const isFormSubmitting = computed(() =>
    shouldUseLocalMirror.value ? localFormSubmitting.value : onlineIsFormSubmitting.value,
  )

  const fetchExercises = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await localFetchExercises()
      return
    }
    await onlineFetchExercises()
  }
  const handleSearch = (): void => {
    if (shouldUseLocalMirror.value) {
      localHandleSearch()
      return
    }
    onlineHandleSearch()
  }
  const changePage = (page: number): void => {
    if (shouldUseLocalMirror.value) {
      localChangePage(page)
      return
    }
    onlineChangePage(page)
  }
  const submitForm = async (data: CreateExerciseData): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await localSubmitForm(data)
      return
    }
    await onlineSubmitForm(data)
  }

  const { schedule, flush } = useDebouncedCallback(() => {
    void handleSearch()
  })

  const triggerSearch = (immediate = false): void => {
    if (immediate) {
      flush()
    } else {
      schedule()
    }
  }

  const onKeywordInput = (val: string): void => {
    queryParams.keyword = val
    triggerSearch(val === '')
  }

  const handleChipClick = (part: string): void => {
    if (queryParams.keyword === part) return
    queryParams.keyword = part
    triggerSearch(true)
  }

  const handleToggleScope = (): void => {
    const scopes: ExerciseScope[] = ['smart', 'mine', 'all']
    const currentIdx = scopes.indexOf(queryParams.scope || 'smart')
    queryParams.scope = scopes[(currentIdx + 1) % 3] as ExerciseScope
    triggerSearch(true)
  }

  watch(visible, (val) => {
    if (!val) return
    queryParams.keyword = ''
    queryParams.page = 1
    queryParams.scope = 'smart'
    void fetchExercises()
  })

  return {
    exerciseList,
    queryParams,
    isLoading,
    totalItems,
    isFormSubmitting,
    showFormDialog,
    openCreate,
    changePage,
    submitForm,
    onKeywordInput,
    handleChipClick,
    handleToggleScope,
    triggerSearch,
  }
}
