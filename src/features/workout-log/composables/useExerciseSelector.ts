import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { useExerciseCatalogSync } from '@/features/exercise-library/composables/useExerciseCatalogSync'
import { mirrorToExerciseItem } from '@/features/exercise-library/offline/mirrorToItem'
import type { ExerciseCatalogMirrorRecord } from '@/features/exercise-library/offline/types'
import type {
  CreateExerciseData,
  ExerciseItem,
  ExerciseQueryParams,
  ExerciseScope,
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

  const refreshLocal = async (): Promise<void> => {
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await exerciseSync.searchOffline(localQueryParams.keyword)
        : await exerciseSync.listOffline()
      localAllRecords.value = records
    } finally {
      localLoading.value = false
    }
  }

  const authStore = useAuthStore()

  /**
   * 不依賴 authStore.user.id 比對：後端 pull sync（GET /v1/exercises/sync）已經只回傳
   * 「公開項目 OR 自己的私人項目」，本機鏡像裡只要 is_public=false 就必定是自己的，
   * 不需要、也不該再靠前端 session 欄位重新判斷一次身分。creator_id 為 null 則是本機手打
   * 尚未推送的自訂動作（一律先建成公開項目），同樣視為「我的」。
   */
  const isMineLocally = (record: ExerciseCatalogMirrorRecord): boolean =>
    !record.isPublic || record.creatorId === null

  /**
   * 只用來擴充 mine scope，涵蓋「建立即分支上線前的舊資料——自己建立過公開項目，但當時還沒有
   * 自動分支，至今仍未被自己 Fork 過」這個邊界案例；正常流程下新建立的公開項目都會在同一次操作
   * 內立刻自動分支，不會落到這裡。依賴 authStore.user.id：GET /v1/users/me 過去曾遺漏這個欄位
   * （已在後端修復，見 fatkai-api 8d664d3，但截至撰寫時尚未上線到 production）。id 不可靠時
   * 這裡永遠比對不到，純粹讓 mine scope 少看到這批舊資料，不會誤判、也不影響上面 isMineLocally
   * 這個完全不靠此欄位的主要判斷。
   */
  const isPublicCreatedByMe = (record: ExerciseCatalogMirrorRecord): boolean =>
    record.isPublic && record.creatorId === authStore.user?.id

  /**
   * scope 篩選對照後端 exercise_repo.py 的 _filter_mine_scope／_filter_all_scope／_filter_smart_scope：
   * - smart：我的私人 ∪（公開排除「我已經 Fork 過」的來源）——parentId 只有推送成功後才會由伺服器
   *   回填（見 mirrorRepository.ts 的 markSynced），推送前的草稿一律是 null，不會誤排除任何東西。
   * - mine：同 smart，但公開那段只留「建立者是我自己、且我還沒 Fork 過」的（排除他人建立的公開）。
   * - all：所有公開 ∪ 我的私人，不做 Fork 排除，單純聯集。
   */
  const scopedClientUuids = computed<Set<string>>(() => {
    const mineRecords = localAllRecords.value.filter(isMineLocally)
    const forkedFromServerIds = new Set(
      mineRecords.map((r) => r.parentId).filter((id): id is number => id !== null),
    )
    const notYetForkedByMe = (r: ExerciseCatalogMirrorRecord): boolean =>
      r.serverId === null || !forkedFromServerIds.has(r.serverId)

    if (localQueryParams.scope === 'mine') {
      const myPublicNotForked = localAllRecords.value.filter(
        (r) => isPublicCreatedByMe(r) && notYetForkedByMe(r),
      )
      return new Set([...mineRecords, ...myPublicNotForked].map((r) => r.clientUuid))
    }
    if (localQueryParams.scope === 'all') {
      const publicOnes = localAllRecords.value.filter((r) => r.isPublic)
      return new Set([...publicOnes, ...mineRecords].map((r) => r.clientUuid))
    }
    const publicOnes = localAllRecords.value.filter(
      (r) => r.isPublic && !isMineLocally(r) && notYetForkedByMe(r),
    )
    return new Set([...mineRecords, ...publicOnes].map((r) => r.clientUuid))
  })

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
