/**
 * 動作庫管理頁（ExerciseLibraryView）專用：本機優先讀取分流，比照
 * useFoodLibraryPage.ts／ExerciseSelectorDrawer.vue 已驗證過的寫法。
 * useExerciseList 本身維持純線上行為不變（ExerciseSelectorDrawer 等既有消費者仍直接使用它）。
 */
import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { mirrorToExerciseItem } from '../offline/mirrorToItem'
import type { CreateExerciseData, ExerciseItem, ExerciseQueryParams } from '../types'

export interface UseExerciseLibraryPageReturn {
  isLoading: Ref<boolean>
  exerciseList: Ref<ExerciseItem[]>
  totalItems: Ref<number>
  queryParams: ExerciseQueryParams
  fetchExercises: () => Promise<void>
  handleSearch: () => void
  handleSortChange: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingItem: Ref<ExerciseItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: ExerciseItem) => void
  submitForm: (data: CreateExerciseData) => Promise<void>
  /** 瀏覽器實際連線狀態，僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕只在這裡是 true 時才該顯示 */
  isPwaStandalone: Ref<boolean>
  isSyncing: Ref<boolean>
  /** 目前是否讀本機目錄快取（離線、或使用者關閉同步開關時強制為 true） */
  shouldReadLocalMirror: ComputedRef<boolean>
  syncNow: () => Promise<void>
}

export function useExerciseLibraryPage(): UseExerciseLibraryPageReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.EXERCISE_LIB,
  )
  const authStore = useAuthStore()
  const exerciseSync = useExerciseCatalogSync()

  const {
    exerciseList: onlineExerciseList,
    totalItems: onlineTotalItems,
    queryParams: onlineQueryParams,
    fetchExercises: onlineFetchExercises,
    handleSearch: onlineHandleSearch,
    changePage: onlineChangePage,
    handleDelete: onlineHandleDelete,
    isLoading: onlineIsLoading,
    showFormDialog,
    editingItem,
    isFormSubmitting: onlineIsFormSubmitting,
    openCreate,
    openEdit: onlineOpenEdit,
    submitForm: onlineSubmitForm,
  } = useExerciseList()

  // 本機優先分流：離線瀏覽動作庫直接查本地目錄快取，不打 API。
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
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
  )
  const isFormSubmitting = computed(() =>
    shouldUseLocalMirror.value ? localFormSubmitting.value : onlineIsFormSubmitting.value,
  )

  const fetchExercises = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await refreshLocal()
      return
    }
    await onlineFetchExercises()
  }
  const handleSearch = (): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = 1
      void refreshLocal()
      return
    }
    onlineHandleSearch()
  }
  const changePage = (page: number): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = page
      return
    }
    onlineChangePage(page)
  }

  const openEdit = (item: ExerciseItem): void => {
    if (shouldUseLocalMirror.value) {
      ElMessage.info('離線瀏覽中，暫不支援編輯，請連線後再試')
      return
    }
    onlineOpenEdit(item)
  }

  const handleDelete = (id: number): Promise<boolean | void> => {
    if (shouldUseLocalMirror.value) {
      ElMessage.info('離線瀏覽中，暫不支援刪除，請連線後再試')
      return Promise.resolve(false)
    }
    return onlineHandleDelete(id)
  }

  const submitForm = async (data: CreateExerciseData): Promise<void> => {
    if (shouldUseLocalMirror.value && !editingItem.value) {
      await localSubmitForm(data)
      return
    }
    await onlineSubmitForm(data)
  }

  onMounted(() => {
    void fetchExercises()
  })

  return {
    isLoading,
    exerciseList,
    totalItems,
    queryParams,
    fetchExercises,
    handleSearch,
    handleSortChange: handleSearch,
    changePage,
    handleDelete,
    showFormDialog,
    editingItem,
    isFormSubmitting,
    openCreate,
    openEdit,
    submitForm,
    isOnline: exerciseSync.isOnline,
    isPwaStandalone: exerciseSync.isPwaStandalone,
    isSyncing: exerciseSync.isSyncing,
    shouldReadLocalMirror: shouldUseLocalMirror,
    syncNow: exerciseSync.syncNow,
  }
}
