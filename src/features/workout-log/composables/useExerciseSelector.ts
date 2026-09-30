import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { resolveCatalogScopeClientUuids } from '@/offline/mirror/catalogScope'
import { SystemModuleCode } from '@/core/types'
import { useExerciseCatalogSync } from '@/features/exercise-library/composables/useExerciseCatalogSync'
import { useExerciseImageUpload } from '@/features/exercise-library/composables/useExerciseImageUpload'
import { updateImageUrl } from '@/features/exercise-library/offline/mirrorRepository'
import { mirrorToExerciseItem } from '@/features/exercise-library/offline/mirrorToItem'
import type { ExerciseCatalogMirrorRecord } from '@/features/exercise-library/offline/types'
import type {
  CreateExerciseData,
  ExerciseItem,
  ExerciseQueryParams,
} from '@/features/exercise-library/types'

export interface UseExerciseSelectorReturn {
  exerciseList: ComputedRef<ExerciseItem[]>
  queryParams: ExerciseQueryParams
  isLoading: ComputedRef<boolean>
  totalItems: ComputedRef<number>
  isFormSubmitting: ComputedRef<boolean>
  showFormDialog: Ref<boolean>
  openCreate: () => void
  changePage: (page: number) => void
  /** 自訂新增的表單能不能一併附代表圖片（有 EXERCISE_LIB＋FILES 權限，且這次新增會先打 API） */
  canAttachImageOnCreate: ComputedRef<boolean>
  /** imageFile：自訂新增時一併選的代表圖片，建立成功後綁到公開根項目 */
  submitForm: (data: CreateExerciseData, imageFile?: File | null) => Promise<void>
  onKeywordInput: (val: string) => void
  handleChipClick: (part: string) => void
  triggerSearch: (immediate?: boolean) => void
}

/**
 * 動作選擇 Drawer 的清單/搜尋/新增邏輯，比照 useDietLogManagerFlow.ts 的本地優先（local-first）架構：
 * 未同步模組強制走本地目錄快取，已同步模組沿用線上 useExerciseList 分頁。
 * visible 開關的重設/載入交由本 composable 內部 watch 擁有，比照同 feature 的
 * useWorkoutHistorySelector.ts／WorkoutHistorySelector.vue 慣例，元件不需自行處理開啟時序。
 * scope 固定為 smart、不提供切換：這裡是「新增到訓練任務」的挑選流程，
 * 讓使用者選到自己已經 Fork 過的公開來源（mine/all）沒有意義、只會製造疑惑，比照
 * useDietLogManagerFlow.ts 同樣不對外暴露 scope 切換。
 */
export function useExerciseSelector(visible: Ref<boolean>): UseExerciseSelectorReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.EXERCISE_LIB,
  )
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

  const { uploadImage } = useExerciseImageUpload(onlineExerciseList)
  const { canCreateOnline, createLocalFirst } = useCatalogLocalFirstCreate({
    moduleCode: SystemModuleCode.EXERCISE_LIB,
    itemLabel: '動作',
    createOffline: exerciseSync.createOffline,
    createOnlineFirst: exerciseSync.createOnlineFirst,
    uploadImage,
    updateImageUrl,
  })
  const { canAttachImageOnCreate, attachImageToCreated } = useCatalogCreateImageAttach({
    moduleCode: SystemModuleCode.EXERCISE_LIB,
    isLocalCreate: () => shouldUseLocalMirror.value && !canCreateOnline.value,
    uploadImage,
    refresh: onlineFetchExercises,
  })

  // 本機優先分流：離線挑選動作直接查本地目錄快取，不打 API。
  // 部位快篩／關鍵字搜尋共用 keyword 欄位是既有 API contract 限制，本機這邊沿用同一套語意。
  // 保留原始 record（而非只留映射後的 ExerciseItem），smart scope 排除「已 fork 過的公開來源」
  // 需要 serverId／parentId，ExerciseItem.id 是 localIdFromClientUuid 產生的合成值，對不上這兩個
  // 真實伺服器欄位。比照 useExerciseLibraryPage.ts 已驗證過的寫法。
  const localAllRecords = ref<ExerciseCatalogMirrorRecord[]>([])
  const localAll = computed<ExerciseItem[]>(() => localAllRecords.value.map(mirrorToExerciseItem))
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive<ExerciseQueryParams>({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
  })

  // latest-wins：舊查詢較晚回應時不覆蓋最新結果／loading（L-089）
  let localRefreshGeneration = 0
  const refreshLocal = async (): Promise<void> => {
    const generation = ++localRefreshGeneration
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await exerciseSync.searchOffline(localQueryParams.keyword)
        : await exerciseSync.listOffline()
      if (generation !== localRefreshGeneration) return
      localAllRecords.value = records
    } finally {
      if (generation === localRefreshGeneration) localLoading.value = false
    }
  }

  const authStore = useAuthStore()

  const scopedClientUuids = computed<Set<string>>(() =>
    resolveCatalogScopeClientUuids(
      localAllRecords.value,
      localQueryParams.scope,
      authStore.user?.id,
    ),
  )

  const scopedLocalList = computed<ExerciseItem[]>(() =>
    localAll.value.filter((ex) => scopedClientUuids.value.has(ex.client_uuid)),
  )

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
  /** 本機優先模式的新增：連線正常先打 API（可一併附圖），離線才存本機草稿，見 useCatalogLocalFirstCreate */
  const localSubmitForm = async (
    data: CreateExerciseData,
    imageFile?: File | null,
  ): Promise<void> => {
    localFormSubmitting.value = true
    try {
      const input = {
        name: data.name,
        part: data.part ?? null,
        exerciseType: data.exercise_type ?? null,
        description: data.description ?? null,
      }
      const created = await createLocalFirst(input, canAttachImageOnCreate.value ? imageFile : null)
      if (!created) return
      showFormDialog.value = false
      await refreshLocal()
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
  const submitForm = async (data: CreateExerciseData, imageFile?: File | null): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await localSubmitForm(data, imageFile)
      return
    }
    const created = await onlineSubmitForm(data)
    if (created && imageFile && canAttachImageOnCreate.value) {
      await attachImageToCreated(created, imageFile)
    }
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
    canAttachImageOnCreate,
    submitForm,
    onKeywordInput,
    handleChipClick,
    triggerSearch,
  }
}
